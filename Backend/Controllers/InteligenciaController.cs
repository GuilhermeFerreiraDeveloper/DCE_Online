using DCE.Api.Data;
using DCE.Api.Exceptions;
using DCE.Api.Extensions;
using DCE.Api.Models;
using DCE.Api.Models.Dtos;
using DCE.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DCE.Api.Controllers;

/// <summary>
/// Módulo de Inteligência Institucional — central privada de registros de gangs/facções.
/// Acesso restrito: Comando (Nível 1) e oficiais com a permissão extra <c>inteligencia</c>.
/// Toda a autorização é validada no backend (a policy é aplicada em todas as operações).
/// </summary>
[ApiController]
[Route("api/inteligencia")]
[Authorize(Policy = "Inteligencia")]
public class InteligenciaController : ControllerBase
{
    private const long TamanhoMaximoEvidencia = 5 * 1024 * 1024; // 5 MB

    // Formatos aceitos para evidências: JPG, JPEG, PNG e WEBP (conforme especificação).
    private static readonly HashSet<string> TiposEvidencia = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
    };

    private readonly DceDbContext _db;

    public InteligenciaController(DceDbContext db) => _db = db;

    private int OperadorId => User.GetId();
    private bool EhComando => User.GetNivelAcesso() == 1;

    // ================= Projeções (traduzíveis pelo EF Core) =================

    private sealed class ResumoProjecao
    {
        public int Id { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string? NomeAlternativo { get; set; }
        public string? Sigla { get; set; }
        public List<string> Cores { get; set; } = new();
        public string? AreaAtuacao { get; set; }
        public CategoriaOrganizacao Categoria { get; set; }
        public SituacaoRegistro Situacao { get; set; }
        public int? CapaId { get; set; }
        public int TotalPessoas { get; set; }
        public int TotalEvidencias { get; set; }
        public int TotalAnotacoes { get; set; }
        public DateTime CriadoEm { get; set; }
        public DateTime AtualizadoEm { get; set; }
    }

    private sealed class DetalheProjecao
    {
        public int Id { get; set; }
        public string Nome { get; set; } = string.Empty;
        public string? NomeAlternativo { get; set; }
        public string? Sigla { get; set; }
        public List<string> Cores { get; set; } = new();
        public string? AreaAtuacao { get; set; }
        public CategoriaOrganizacao Categoria { get; set; }
        public SituacaoRegistro Situacao { get; set; }
        public int? CapaId { get; set; }
        public int TotalPessoas { get; set; }
        public int TotalEvidencias { get; set; }
        public int TotalAnotacoes { get; set; }
        public DateTime CriadoEm { get; set; }
        public DateTime AtualizadoEm { get; set; }
        public string? Descricao { get; set; }
        public string? Observacoes { get; set; }
        public int? CriadoPorId { get; set; }
        public string? CriadoPorNome { get; set; }
    }

    private static IQueryable<ResumoProjecao> ProjetarResumo(IQueryable<OrganizacaoInteligencia> query) =>
        query.Select(o => new ResumoProjecao
        {
            Id = o.Id,
            Nome = o.Nome,
            NomeAlternativo = o.NomeAlternativo,
            Sigla = o.Sigla,
            Cores = o.Cores,
            AreaAtuacao = o.AreaAtuacao,
            Categoria = o.Categoria,
            Situacao = o.Situacao,
            CapaId = o.Evidencias.OrderBy(e => e.Id).Select(e => (int?)e.Id).FirstOrDefault(),
            TotalPessoas = o.Vinculos.Count,
            TotalEvidencias = o.Evidencias.Count,
            TotalAnotacoes = o.Anotacoes.Count,
            CriadoEm = o.CriadoEm,
            AtualizadoEm = o.AtualizadoEm,
        });

    private static OrganizacaoResumoDto ParaResumo(ResumoProjecao r) => new()
    {
        Id = r.Id,
        Nome = r.Nome,
        NomeAlternativo = r.NomeAlternativo,
        Sigla = r.Sigla,
        Cores = r.Cores,
        AreaAtuacao = r.AreaAtuacao,
        Categoria = r.Categoria,
        Situacao = r.Situacao,
        ImagemUrl = UrlCapa(r.CapaId),
        TotalPessoas = r.TotalPessoas,
        TotalEvidencias = r.TotalEvidencias,
        TotalAnotacoes = r.TotalAnotacoes,
        CriadoEm = r.CriadoEm,
        AtualizadoEm = r.AtualizadoEm,
    };

    private static OrganizacaoDetalheDto ParaDetalhe(DetalheProjecao d) => new()
    {
        Id = d.Id,
        Nome = d.Nome,
        NomeAlternativo = d.NomeAlternativo,
        Sigla = d.Sigla,
        Cores = d.Cores,
        AreaAtuacao = d.AreaAtuacao,
        Categoria = d.Categoria,
        Situacao = d.Situacao,
        ImagemUrl = UrlCapa(d.CapaId),
        TotalPessoas = d.TotalPessoas,
        TotalEvidencias = d.TotalEvidencias,
        TotalAnotacoes = d.TotalAnotacoes,
        CriadoEm = d.CriadoEm,
        AtualizadoEm = d.AtualizadoEm,
        Descricao = d.Descricao,
        Observacoes = d.Observacoes,
        CriadoPorId = d.CriadoPorId,
        CriadoPorNome = d.CriadoPorNome,
    };

    private static string? UrlCapa(int? capaId) =>
        capaId is null ? null : $"/api/inteligencia/evidencias/{capaId}/arquivo";

    // =============================== Painel / Resumo ===============================

    /// <summary>Indicadores do painel principal de Inteligência.</summary>
    [HttpGet("resumo")]
    public async Task<ActionResult<ResumoInteligenciaDto>> Resumo()
    {
        var limiteRecente = DateTime.UtcNow.AddDays(-7);

        var totalOrganizacoes = await _db.OrganizacoesInteligencia.CountAsync();
        var registrosAtivos = await _db.OrganizacoesInteligencia
            .CountAsync(o => o.Situacao == SituacaoRegistro.Ativo);
        var totalEvidencias = await _db.InteligenciaEvidencias.CountAsync();
        var atualizadosRecentes = await _db.OrganizacoesInteligencia
            .CountAsync(o => o.AtualizadoEm >= limiteRecente);

        // Pessoas vinculadas distintas (por passaporte ou, na ausência, pelo nome).
        var totalPessoas = await _db.InteligenciaVinculos
            .Select(v => v.PessoaPassaporte ?? v.PessoaNome)
            .Distinct()
            .CountAsync();

        var ultimos = await ProjetarResumo(
                _db.OrganizacoesInteligencia.AsNoTracking().OrderByDescending(o => o.CriadoEm).Take(5))
            .ToListAsync();

        var recentes = await ProjetarResumo(
                _db.OrganizacoesInteligencia.AsNoTracking().OrderByDescending(o => o.AtualizadoEm).Take(5))
            .ToListAsync();

        return Ok(new ResumoInteligenciaDto
        {
            TotalOrganizacoes = totalOrganizacoes,
            RegistrosAtivos = registrosAtivos,
            TotalPessoasVinculadas = totalPessoas,
            TotalEvidencias = totalEvidencias,
            AtualizadosRecentes = atualizadosRecentes,
            UltimosRegistros = ultimos.Select(ParaResumo).ToList(),
            AtualizadosRecentemente = recentes.Select(ParaResumo).ToList(),
        });
    }

    // =============================== Organizações ===============================

    /// <summary>Lista organizações com filtros por situação, categoria, data e termo de busca.</summary>
    [HttpGet("organizacoes")]
    public async Task<ActionResult<List<OrganizacaoResumoDto>>> ListarOrganizacoes(
        [FromQuery] string? busca,
        [FromQuery] SituacaoRegistro? situacao,
        [FromQuery] CategoriaOrganizacao? categoria,
        [FromQuery] DateTime? de,
        [FromQuery] DateTime? ate)
    {
        var query = _db.OrganizacoesInteligencia.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            query = query.Where(o =>
                EF.Functions.ILike(o.Nome, $"%{termo}%") ||
                (o.NomeAlternativo != null && EF.Functions.ILike(o.NomeAlternativo, $"%{termo}%")) ||
                (o.Sigla != null && EF.Functions.ILike(o.Sigla, $"%{termo}%")) ||
                (o.AreaAtuacao != null && EF.Functions.ILike(o.AreaAtuacao, $"%{termo}%")));
        }

        if (situacao is not null) query = query.Where(o => o.Situacao == situacao);
        if (categoria is not null) query = query.Where(o => o.Categoria == categoria);
        if (de is not null) query = query.Where(o => o.CriadoEm >= de);
        if (ate is not null) query = query.Where(o => o.CriadoEm <= ate);

        var lista = await ProjetarResumo(query.OrderByDescending(o => o.AtualizadoEm)).ToListAsync();

        return Ok(lista.Select(ParaResumo).ToList());
    }

    /// <summary>Detalhe completo de uma organização.</summary>
    [HttpGet("organizacoes/{id:int}")]
    public async Task<ActionResult<OrganizacaoDetalheDto>> ObterOrganizacao(int id)
    {
        var detalhe = await _db.OrganizacoesInteligencia.AsNoTracking()
            .Where(o => o.Id == id)
            .Select(o => new DetalheProjecao
            {
                Id = o.Id,
                Nome = o.Nome,
                NomeAlternativo = o.NomeAlternativo,
                Sigla = o.Sigla,
                Cores = o.Cores,
                AreaAtuacao = o.AreaAtuacao,
                Categoria = o.Categoria,
                Situacao = o.Situacao,
                CapaId = o.Evidencias.OrderBy(e => e.Id).Select(e => (int?)e.Id).FirstOrDefault(),
                TotalPessoas = o.Vinculos.Count,
                TotalEvidencias = o.Evidencias.Count,
                TotalAnotacoes = o.Anotacoes.Count,
                CriadoEm = o.CriadoEm,
                AtualizadoEm = o.AtualizadoEm,
                Descricao = o.Descricao,
                Observacoes = o.Observacoes,
                CriadoPorId = o.CriadoPorId,
                CriadoPorNome = o.CriadoPor != null ? o.CriadoPor.Nome : null,
            })
            .FirstOrDefaultAsync()
            ?? throw AppException.NaoEncontrado("Registro não encontrado.");

        return Ok(ParaDetalhe(detalhe));
    }

    /// <summary>Cadastra uma nova organização (gang/facção). Sem limite de registros.</summary>
    [HttpPost("organizacoes")]
    public async Task<ActionResult<OrganizacaoDetalheDto>> CriarOrganizacao([FromBody] CriarOrganizacaoRequest req)
    {
        var nome = req.Nome.Trim();
        if (await _db.OrganizacoesInteligencia.AnyAsync(o => EF.Functions.ILike(o.Nome, nome)))
            throw AppException.Conflito("Já existe um registro com este nome.");

        var org = new OrganizacaoInteligencia
        {
            Nome = nome,
            NomeAlternativo = string.IsNullOrWhiteSpace(req.NomeAlternativo) ? null : req.NomeAlternativo.Trim(),
            Sigla = string.IsNullOrWhiteSpace(req.Sigla) ? null : req.Sigla.Trim(),
            Descricao = req.Descricao,
            Cores = LimparCores(req.Cores),
            AreaAtuacao = req.AreaAtuacao,
            Categoria = req.Categoria,
            Situacao = req.Situacao,
            Observacoes = req.Observacoes,
            CriadoPorId = OperadorId,
            CriadoEm = DateTime.UtcNow,
            AtualizadoEm = DateTime.UtcNow,
        };

        _db.OrganizacoesInteligencia.Add(org);
        await _db.SaveChangesAsync();

        RegistrarHistorico(org.Id, EntidadeInteligencia.Organizacao, org.Id, "CRIACAO",
            $"Criou o registro '{org.Nome}'.");
        await _db.SaveChangesAsync();

        return await ObterOrganizacao(org.Id);
    }

    /// <summary>Atualiza os dados de uma organização.</summary>
    [HttpPut("organizacoes/{id:int}")]
    public async Task<ActionResult<OrganizacaoDetalheDto>> AtualizarOrganizacao(int id, [FromBody] AtualizarOrganizacaoRequest req)
    {
        var org = await _db.OrganizacoesInteligencia.FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Registro não encontrado.");

        var alteracoes = new List<string>();

        if (req.Nome is not null && req.Nome.Trim() != org.Nome)
        {
            var nome = req.Nome.Trim();
            if (string.IsNullOrWhiteSpace(nome))
                throw AppException.Validacao("O nome não pode ficar em branco.");
            if (await _db.OrganizacoesInteligencia.AnyAsync(o => o.Id != id && EF.Functions.ILike(o.Nome, nome)))
                throw AppException.Conflito("Já existe um registro com este nome.");
            alteracoes.Add($"nome: '{org.Nome}' → '{nome}'");
            org.Nome = nome;
        }

        if (req.NomeAlternativo is not null)
        {
            var valor = string.IsNullOrWhiteSpace(req.NomeAlternativo) ? null : req.NomeAlternativo.Trim();
            if (valor != org.NomeAlternativo) { alteracoes.Add("nome alternativo"); org.NomeAlternativo = valor; }
        }

        if (req.Sigla is not null)
        {
            var valor = string.IsNullOrWhiteSpace(req.Sigla) ? null : req.Sigla.Trim();
            if (valor != org.Sigla) { alteracoes.Add("sigla"); org.Sigla = valor; }
        }

        if (req.Descricao is not null && req.Descricao != org.Descricao)
        {
            alteracoes.Add("descrição");
            org.Descricao = req.Descricao;
        }

        if (req.Cores is not null)
        {
            var cores = LimparCores(req.Cores);
            if (!cores.SequenceEqual(org.Cores)) { alteracoes.Add("cores"); org.Cores = cores; }
        }

        if (req.AreaAtuacao is not null && req.AreaAtuacao != org.AreaAtuacao)
        {
            alteracoes.Add("área de atuação");
            org.AreaAtuacao = req.AreaAtuacao;
        }

        if (req.Categoria is not null && req.Categoria != org.Categoria)
        {
            alteracoes.Add($"categoria: {org.Categoria} → {req.Categoria}");
            org.Categoria = req.Categoria.Value;
        }

        if (req.Situacao is not null && req.Situacao != org.Situacao)
        {
            alteracoes.Add($"situação: {org.Situacao} → {req.Situacao}");
            org.Situacao = req.Situacao.Value;
        }

        if (req.Observacoes is not null && req.Observacoes != org.Observacoes)
        {
            alteracoes.Add("observações");
            org.Observacoes = req.Observacoes;
        }

        if (alteracoes.Count > 0)
        {
            org.AtualizadoEm = DateTime.UtcNow;
            RegistrarHistorico(org.Id, EntidadeInteligencia.Organizacao, org.Id, "ATUALIZACAO",
                $"Alterou: {string.Join("; ", alteracoes)}.");
        }

        await _db.SaveChangesAsync();
        return await ObterOrganizacao(org.Id);
    }

    /// <summary>Arquiva um registro (soft, alterando a situação).</summary>
    [HttpPost("organizacoes/{id:int}/arquivar")]
    public async Task<ActionResult<OrganizacaoDetalheDto>> ArquivarOrganizacao(int id)
    {
        var org = await _db.OrganizacoesInteligencia.FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Registro não encontrado.");

        if (org.Situacao != SituacaoRegistro.Arquivado)
        {
            var anterior = org.Situacao;
            org.Situacao = SituacaoRegistro.Arquivado;
            org.AtualizadoEm = DateTime.UtcNow;
            RegistrarHistorico(org.Id, EntidadeInteligencia.Organizacao, org.Id, "ARQUIVAMENTO",
                $"Arquivou o registro (situação anterior: {anterior}).");
            await _db.SaveChangesAsync();
        }

        return await ObterOrganizacao(org.Id);
    }

    /// <summary>Remove permanentemente um registro (exclusivo do Comando/Nível 1).</summary>
    [HttpDelete("organizacoes/{id:int}")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<OkResponse>> ExcluirOrganizacao(int id)
    {
        var org = await _db.OrganizacoesInteligencia.FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Registro não encontrado.");

        var nome = org.Nome;
        _db.OrganizacoesInteligencia.Remove(org);
        await _db.SaveChangesAsync();

        // O histórico é preservado (sem FK) mesmo após a exclusão do registro.
        RegistrarHistorico(id, EntidadeInteligencia.Organizacao, id, "EXCLUSAO",
            $"Excluiu o registro '{nome}'.");
        await _db.SaveChangesAsync();

        return Ok(new OkResponse());
    }

    // ================================= Vínculos =================================

    [HttpGet("organizacoes/{id:int}/vinculos")]
    public async Task<ActionResult<List<VinculoDto>>> ListarVinculos(int id)
    {
        await GarantirOrganizacaoAsync(id);

        var lista = await _db.InteligenciaVinculos.AsNoTracking()
            .Where(v => v.OrganizacaoId == id)
            .OrderByDescending(v => v.CriadoEm)
            .Select(v => new VinculoDto
            {
                Id = v.Id,
                OrganizacaoId = v.OrganizacaoId,
                DetentoId = v.DetentoId,
                PessoaNome = v.PessoaNome,
                PessoaPassaporte = v.PessoaPassaporte,
                Descricao = v.Descricao,
                OrigemInformacao = v.OrigemInformacao,
                Confiabilidade = v.Confiabilidade,
                Situacao = v.Situacao,
                Observacoes = v.Observacoes,
                RegistradoPorId = v.RegistradoPorId,
                RegistradoPorNome = v.RegistradoPor != null ? v.RegistradoPor.Nome : null,
                CriadoEm = v.CriadoEm,
                AtualizadoEm = v.AtualizadoEm,
            })
            .ToListAsync();

        return Ok(lista);
    }

    /// <summary>Cria um vínculo pessoa↔organização, reaproveitando fichas já existentes (sem duplicar).</summary>
    [HttpPost("organizacoes/{id:int}/vinculos")]
    public async Task<ActionResult<VinculoDto>> CriarVinculo(int id, [FromBody] CriarVinculoRequest req)
    {
        await GarantirOrganizacaoAsync(id);

        Detento? detento = null;
        if (req.DetentoId is not null)
        {
            detento = await _db.Detentos.FirstOrDefaultAsync(d => d.Id == req.DetentoId)
                ?? throw AppException.NaoEncontrado("Pessoa não encontrada no sistema.");
        }
        else if (!string.IsNullOrWhiteSpace(req.PessoaPassaporte))
        {
            var passaporte = req.PessoaPassaporte.Trim();
            detento = await _db.Detentos.FirstOrDefaultAsync(d => d.PassaporteDetento == passaporte);
        }

        var nome = detento?.NomeDetento ?? req.PessoaNome?.Trim();
        if (string.IsNullOrWhiteSpace(nome))
            throw AppException.Validacao("Informe a pessoa (nome ou passaporte) a ser vinculada.");

        var passaporteFinal = detento?.PassaporteDetento ?? req.PessoaPassaporte?.Trim();

        // Evita vínculo duplicado da mesma pessoa à mesma organização.
        if (await _db.InteligenciaVinculos.AnyAsync(v =>
                v.OrganizacaoId == id &&
                ((detento != null && v.DetentoId == detento.Id) ||
                 (passaporteFinal != null && v.PessoaPassaporte == passaporteFinal))))
            throw AppException.Conflito("Esta pessoa já está vinculada a este registro.");

        var vinculo = new OrganizacaoVinculoPessoa
        {
            OrganizacaoId = id,
            DetentoId = detento?.Id,
            PessoaNome = nome!,
            PessoaPassaporte = passaporteFinal,
            Descricao = req.Descricao,
            OrigemInformacao = req.OrigemInformacao,
            Confiabilidade = req.Confiabilidade,
            Situacao = req.Situacao,
            Observacoes = req.Observacoes,
            RegistradoPorId = OperadorId,
            CriadoEm = DateTime.UtcNow,
            AtualizadoEm = DateTime.UtcNow,
        };

        _db.InteligenciaVinculos.Add(vinculo);
        await _db.SaveChangesAsync();

        await TocarAtualizacao(id);
        RegistrarHistorico(id, EntidadeInteligencia.Vinculo, vinculo.Id, "CRIACAO_VINCULO",
            $"Vinculou '{nome}' (situação: {vinculo.Situacao}).");
        await _db.SaveChangesAsync();

        return await ObterVinculo(id, vinculo.Id);
    }

    [HttpPut("vinculos/{id:int}")]
    public async Task<ActionResult<VinculoDto>> AtualizarVinculo(int id, [FromBody] AtualizarVinculoRequest req)
    {
        var vinculo = await _db.InteligenciaVinculos.FirstOrDefaultAsync(v => v.Id == id)
            ?? throw AppException.NaoEncontrado("Vínculo não encontrado.");

        var alteracoes = new List<string>();

        if (req.Descricao is not null && req.Descricao != vinculo.Descricao) { alteracoes.Add("descrição"); vinculo.Descricao = req.Descricao; }
        if (req.OrigemInformacao is not null && req.OrigemInformacao != vinculo.OrigemInformacao) { alteracoes.Add("origem da informação"); vinculo.OrigemInformacao = req.OrigemInformacao; }
        if (req.Confiabilidade is not null && req.Confiabilidade != vinculo.Confiabilidade) { alteracoes.Add($"confiabilidade: {vinculo.Confiabilidade} → {req.Confiabilidade}"); vinculo.Confiabilidade = req.Confiabilidade.Value; }
        if (req.Situacao is not null && req.Situacao != vinculo.Situacao) { alteracoes.Add($"situação: {vinculo.Situacao} → {req.Situacao}"); vinculo.Situacao = req.Situacao.Value; }
        if (req.Observacoes is not null && req.Observacoes != vinculo.Observacoes) { alteracoes.Add("observações"); vinculo.Observacoes = req.Observacoes; }

        if (alteracoes.Count > 0)
        {
            vinculo.AtualizadoEm = DateTime.UtcNow;
            await TocarAtualizacao(vinculo.OrganizacaoId);
            RegistrarHistorico(vinculo.OrganizacaoId, EntidadeInteligencia.Vinculo, vinculo.Id, "ATUALIZACAO_VINCULO",
                $"Alterou o vínculo de '{vinculo.PessoaNome}': {string.Join("; ", alteracoes)}.");
        }

        await _db.SaveChangesAsync();
        return await ObterVinculo(vinculo.OrganizacaoId, vinculo.Id);
    }

    [HttpDelete("vinculos/{id:int}")]
    public async Task<ActionResult<OkResponse>> ExcluirVinculo(int id)
    {
        var vinculo = await _db.InteligenciaVinculos.FirstOrDefaultAsync(v => v.Id == id)
            ?? throw AppException.NaoEncontrado("Vínculo não encontrado.");

        var orgId = vinculo.OrganizacaoId;
        var nome = vinculo.PessoaNome;

        _db.InteligenciaVinculos.Remove(vinculo);
        await _db.SaveChangesAsync();

        await TocarAtualizacao(orgId);
        RegistrarHistorico(orgId, EntidadeInteligencia.Vinculo, id, "EXCLUSAO_VINCULO",
            $"Removeu o vínculo de '{nome}'.");
        await _db.SaveChangesAsync();

        return Ok(new OkResponse());
    }

    /// <summary>Pesquisa pessoas já cadastradas no sistema DCE (por nome ou passaporte).</summary>
    [HttpGet("pessoas")]
    public async Task<ActionResult<List<PessoaBuscaDto>>> BuscarPessoas([FromQuery] string? busca)
    {
        var query = _db.Detentos.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            query = query.Where(d =>
                EF.Functions.ILike(d.NomeDetento, $"%{termo}%") ||
                EF.Functions.ILike(d.PassaporteDetento, $"%{termo}%"));
        }

        var lista = await query
            .OrderBy(d => d.NomeDetento)
            .Take(30)
            .Select(d => new PessoaBuscaDto
            {
                DetentoId = d.Id,
                Passaporte = d.PassaporteDetento,
                Nome = d.NomeDetento,
                FotoUrl = d.FotoUrl,
                EmCustodia = d.StatusPrisao == StatusPrisao.EmCustodia,
                Foragido = d.StatusPrisao == StatusPrisao.Foragido,
                TotalFichas = d.Historicos.Count,
            })
            .ToListAsync();

        return Ok(lista);
    }

    // ================================ Evidências ================================

    [HttpGet("organizacoes/{id:int}/evidencias")]
    public async Task<ActionResult<List<EvidenciaDto>>> ListarEvidencias(int id)
    {
        await GarantirOrganizacaoAsync(id);

        var lista = await _db.InteligenciaEvidencias.AsNoTracking()
            .Where(e => e.OrganizacaoId == id)
            .OrderByDescending(e => e.CriadoEm)
            .Select(e => new EvidenciaRow
            {
                Id = e.Id,
                OrganizacaoId = e.OrganizacaoId,
                NomeOriginal = e.NomeOriginal,
                MimeType = e.MimeType,
                TamanhoBytes = e.TamanhoBytes,
                Legenda = e.Legenda,
                Descricao = e.Descricao,
                EnviadoPorId = e.EnviadoPorId,
                EnviadoPorNome = e.EnviadoPor != null ? e.EnviadoPor.Nome : null,
                CriadoEm = e.CriadoEm,
            })
            .ToListAsync();

        return Ok(lista.Select(ParaEvidencia).ToList());
    }

    private sealed class EvidenciaRow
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
    }

    private static EvidenciaDto ParaEvidencia(EvidenciaRow e) => new()
    {
        Id = e.Id,
        OrganizacaoId = e.OrganizacaoId,
        NomeOriginal = e.NomeOriginal,
        MimeType = e.MimeType,
        TamanhoBytes = e.TamanhoBytes,
        Legenda = e.Legenda,
        Descricao = e.Descricao,
        EnviadoPorId = e.EnviadoPorId,
        EnviadoPorNome = e.EnviadoPorNome,
        CriadoEm = e.CriadoEm,
        Url = $"/api/inteligencia/evidencias/{e.Id}/arquivo",
    };

    /// <summary>Anexa uma imagem/evidência (recebida como data URL: arquivo, arrastar ou CTRL+V).</summary>
    [HttpPost("organizacoes/{id:int}/evidencias")]
    public async Task<ActionResult<EvidenciaDto>> UploadEvidencia(int id, [FromBody] UploadEvidenciaRequest req)
    {
        await GarantirOrganizacaoAsync(id);

        var (mime, bytes) = DecodificarDataUrl(req.DataUrl);

        if (!TiposEvidencia.Contains(mime))
            throw AppException.Validacao($"Formato não permitido: {mime}. Use JPG, JPEG, PNG ou WEBP.");
        if (bytes.Length == 0)
            throw AppException.Validacao("A imagem enviada está vazia.");
        if (bytes.Length > TamanhoMaximoEvidencia)
            throw AppException.Validacao("A imagem excede o limite máximo de 5 MB.");

        var extensao = mime.Split('/').LastOrDefault() ?? "png";
        var nome = string.IsNullOrWhiteSpace(req.NomeOriginal)
            ? $"evidencia-{DateTime.UtcNow:yyyyMMddHHmmss}.{extensao}"
            : req.NomeOriginal.Trim();

        var evidencia = new OrganizacaoEvidencia
        {
            OrganizacaoId = id,
            NomeOriginal = nome,
            MimeType = mime == "image/jpg" ? "image/jpeg" : mime,
            TamanhoBytes = bytes.LongLength,
            Dados = bytes,
            Legenda = req.Legenda,
            Descricao = req.Descricao,
            EnviadoPorId = OperadorId,
            CriadoEm = DateTime.UtcNow,
        };

        _db.InteligenciaEvidencias.Add(evidencia);
        await _db.SaveChangesAsync();

        await TocarAtualizacao(id);
        RegistrarHistorico(id, EntidadeInteligencia.Evidencia, evidencia.Id, "UPLOAD_EVIDENCIA",
            $"Anexou a evidência '{nome}'.");
        await _db.SaveChangesAsync();

        return Ok(ParaEvidencia(new EvidenciaRow
        {
            Id = evidencia.Id,
            OrganizacaoId = id,
            NomeOriginal = evidencia.NomeOriginal,
            MimeType = evidencia.MimeType,
            TamanhoBytes = evidencia.TamanhoBytes,
            Legenda = evidencia.Legenda,
            Descricao = evidencia.Descricao,
            EnviadoPorId = evidencia.EnviadoPorId,
            EnviadoPorNome = User.GetNome(),
            CriadoEm = evidencia.CriadoEm,
        }));
    }

    [HttpPut("evidencias/{id:int}")]
    public async Task<ActionResult<EvidenciaDto>> AtualizarEvidencia(int id, [FromBody] AtualizarEvidenciaRequest req)
    {
        var evidencia = await _db.InteligenciaEvidencias
            .Include(e => e.EnviadoPor)
            .FirstOrDefaultAsync(e => e.Id == id)
            ?? throw AppException.NaoEncontrado("Evidência não encontrada.");

        var alteracoes = new List<string>();
        if (req.Legenda is not null && req.Legenda != evidencia.Legenda) { alteracoes.Add("legenda"); evidencia.Legenda = req.Legenda; }
        if (req.Descricao is not null && req.Descricao != evidencia.Descricao) { alteracoes.Add("descrição"); evidencia.Descricao = req.Descricao; }

        if (alteracoes.Count > 0)
        {
            RegistrarHistorico(evidencia.OrganizacaoId, EntidadeInteligencia.Evidencia, evidencia.Id, "ATUALIZACAO_EVIDENCIA",
                $"Alterou {string.Join(" e ", alteracoes)} da evidência '{evidencia.NomeOriginal}'.");
            await _db.SaveChangesAsync();
        }

        return Ok(ParaEvidencia(new EvidenciaRow
        {
            Id = evidencia.Id,
            OrganizacaoId = evidencia.OrganizacaoId,
            NomeOriginal = evidencia.NomeOriginal,
            MimeType = evidencia.MimeType,
            TamanhoBytes = evidencia.TamanhoBytes,
            Legenda = evidencia.Legenda,
            Descricao = evidencia.Descricao,
            EnviadoPorId = evidencia.EnviadoPorId,
            EnviadoPorNome = evidencia.EnviadoPor?.Nome,
            CriadoEm = evidencia.CriadoEm,
        }));
    }

    [HttpDelete("evidencias/{id:int}")]
    public async Task<ActionResult<OkResponse>> ExcluirEvidencia(int id)
    {
        var evidencia = await _db.InteligenciaEvidencias.FirstOrDefaultAsync(e => e.Id == id)
            ?? throw AppException.NaoEncontrado("Evidência não encontrada.");

        // Exclusão permitida ao autor do envio ou ao Comando (Nível 1).
        if (!EhComando && evidencia.EnviadoPorId != OperadorId)
            throw AppException.AcessoNegado("Apenas o autor do envio ou o Comando podem excluir esta evidência.");

        var orgId = evidencia.OrganizacaoId;
        var nome = evidencia.NomeOriginal;

        _db.InteligenciaEvidencias.Remove(evidencia);
        await _db.SaveChangesAsync();

        await TocarAtualizacao(orgId);
        RegistrarHistorico(orgId, EntidadeInteligencia.Evidencia, id, "EXCLUSAO_EVIDENCIA",
            $"Removeu a evidência '{nome}'.");
        await _db.SaveChangesAsync();

        return Ok(new OkResponse());
    }

    /// <summary>
    /// Serve o binário de uma evidência privada. Requer a permissão do módulo e
    /// não é armazenável em cache (sem URLs públicas permanentes).
    /// </summary>
    [HttpGet("evidencias/{id:int}/arquivo")]
    public async Task<IActionResult> ObterArquivoEvidencia(int id)
    {
        var evidencia = await _db.InteligenciaEvidencias.AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == id);

        if (evidencia is null) return NotFound();

        Response.Headers.CacheControl = "private, no-store";
        return File(evidencia.Dados, evidencia.MimeType);
    }

    // ================================ Anotações ================================

    [HttpGet("organizacoes/{id:int}/anotacoes")]
    public async Task<ActionResult<List<AnotacaoDto>>> ListarAnotacoes(int id)
    {
        await GarantirOrganizacaoAsync(id);

        var lista = await _db.InteligenciaAnotacoes.AsNoTracking()
            .Where(a => a.OrganizacaoId == id)
            .OrderByDescending(a => a.CriadoEm)
            .Select(a => new AnotacaoDto
            {
                Id = a.Id,
                OrganizacaoId = a.OrganizacaoId,
                Titulo = a.Titulo,
                Conteudo = a.Conteudo,
                AutorId = a.AutorId,
                AutorNome = a.Autor != null ? a.Autor.Nome : null,
                AutorPatente = a.Autor != null ? a.Autor.Patente : null,
                CriadoEm = a.CriadoEm,
                AtualizadoEm = a.AtualizadoEm,
                Editado = a.Editado,
            })
            .ToListAsync();

        return Ok(lista);
    }

    [HttpPost("organizacoes/{id:int}/anotacoes")]
    public async Task<ActionResult<AnotacaoDto>> CriarAnotacao(int id, [FromBody] CriarAnotacaoRequest req)
    {
        await GarantirOrganizacaoAsync(id);

        var anotacao = new OrganizacaoAnotacao
        {
            OrganizacaoId = id,
            Titulo = req.Titulo.Trim(),
            Conteudo = req.Conteudo.Trim(),
            AutorId = OperadorId,
            CriadoEm = DateTime.UtcNow,
            AtualizadoEm = DateTime.UtcNow,
            Editado = false,
        };

        _db.InteligenciaAnotacoes.Add(anotacao);
        await _db.SaveChangesAsync();

        await TocarAtualizacao(id);
        RegistrarHistorico(id, EntidadeInteligencia.Anotacao, anotacao.Id, "CRIACAO_ANOTACAO",
            $"Adicionou a anotação '{anotacao.Titulo}'.");
        await _db.SaveChangesAsync();

        return Ok(await ObterAnotacaoDtoAsync(anotacao.Id));
    }

    [HttpPut("anotacoes/{id:int}")]
    public async Task<ActionResult<AnotacaoDto>> AtualizarAnotacao(int id, [FromBody] AtualizarAnotacaoRequest req)
    {
        var anotacao = await _db.InteligenciaAnotacoes.FirstOrDefaultAsync(a => a.Id == id)
            ?? throw AppException.NaoEncontrado("Anotação não encontrada.");

        // Edição restrita ao próprio autor ou ao Comando (Nível 1).
        if (!EhComando && anotacao.AutorId != OperadorId)
            throw AppException.AcessoNegado("Você só pode editar as suas próprias anotações.");

        var alteracoes = new List<string>();
        if (req.Titulo is not null && req.Titulo.Trim() != anotacao.Titulo) { alteracoes.Add("título"); anotacao.Titulo = req.Titulo.Trim(); }
        if (req.Conteudo is not null && req.Conteudo.Trim() != anotacao.Conteudo) { alteracoes.Add("conteúdo"); anotacao.Conteudo = req.Conteudo.Trim(); }

        if (alteracoes.Count > 0)
        {
            anotacao.Editado = true;
            anotacao.AtualizadoEm = DateTime.UtcNow;
            await TocarAtualizacao(anotacao.OrganizacaoId);
            RegistrarHistorico(anotacao.OrganizacaoId, EntidadeInteligencia.Anotacao, anotacao.Id, "EDICAO_ANOTACAO",
                $"Editou a anotação '{anotacao.Titulo}' ({string.Join(" e ", alteracoes)}).");
            await _db.SaveChangesAsync();
        }

        return Ok(await ObterAnotacaoDtoAsync(anotacao.Id));
    }

    [HttpDelete("anotacoes/{id:int}")]
    public async Task<ActionResult<OkResponse>> ExcluirAnotacao(int id)
    {
        var anotacao = await _db.InteligenciaAnotacoes.FirstOrDefaultAsync(a => a.Id == id)
            ?? throw AppException.NaoEncontrado("Anotação não encontrada.");

        if (!EhComando && anotacao.AutorId != OperadorId)
            throw AppException.AcessoNegado("Você só pode excluir as suas próprias anotações.");

        var orgId = anotacao.OrganizacaoId;
        var titulo = anotacao.Titulo;

        _db.InteligenciaAnotacoes.Remove(anotacao);
        await _db.SaveChangesAsync();

        await TocarAtualizacao(orgId);
        RegistrarHistorico(orgId, EntidadeInteligencia.Anotacao, id, "EXCLUSAO_ANOTACAO",
            $"Removeu a anotação '{titulo}'.");
        await _db.SaveChangesAsync();

        return Ok(new OkResponse());
    }

    // ========================== Histórico de alterações ==========================

    [HttpGet("organizacoes/{id:int}/historico")]
    public async Task<ActionResult<List<HistoricoInteligenciaDto>>> Historico(int id)
    {
        await GarantirOrganizacaoAsync(id);

        var lista = await _db.InteligenciaAuditoria.AsNoTracking()
            .Where(h => h.OrganizacaoId == id)
            .OrderByDescending(h => h.CriadoEm)
            .Take(300)
            .Select(h => new HistoricoInteligenciaDto
            {
                Id = h.Id,
                OrganizacaoId = h.OrganizacaoId,
                Entidade = h.Entidade,
                EntidadeId = h.EntidadeId,
                Acao = h.Acao,
                Detalhe = h.Detalhe,
                OficialId = h.OficialId,
                OficialNome = h.Oficial != null ? h.Oficial.Nome : null,
                CriadoEm = h.CriadoEm,
            })
            .ToListAsync();

        return Ok(lista);
    }

    /// <summary>Histórico global recente do módulo (inclui concessões/revogações de acesso).</summary>
    [HttpGet("historico")]
    public async Task<ActionResult<List<HistoricoInteligenciaDto>>> HistoricoGlobal()
    {
        var lista = await _db.InteligenciaAuditoria.AsNoTracking()
            .OrderByDescending(h => h.CriadoEm)
            .Take(200)
            .Select(h => new HistoricoInteligenciaDto
            {
                Id = h.Id,
                OrganizacaoId = h.OrganizacaoId,
                Entidade = h.Entidade,
                EntidadeId = h.EntidadeId,
                Acao = h.Acao,
                Detalhe = h.Detalhe,
                OficialId = h.OficialId,
                OficialNome = h.Oficial != null ? h.Oficial.Nome : null,
                CriadoEm = h.CriadoEm,
            })
            .ToListAsync();

        return Ok(lista);
    }

    // ====================== Gestão de acesso (Comando/Nível 1) ======================

    /// <summary>Lista os oficiais autorizados a acessar o módulo de Inteligência.</summary>
    [HttpGet("acessos")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<List<OficialDto>>> ListarAcessos()
    {
        var lista = await _db.Oficiais.AsNoTracking()
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .Where(o => o.Inteligencia)
            .OrderBy(o => o.Nome)
            .ToListAsync();

        return Ok(lista.Select(DtoMapper.ParaDto).ToList());
    }

    /// <summary>Concede a permissão de acesso ao módulo (exclusivo do Comando).</summary>
    [HttpPost("acessos/{id:int}/conceder")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<OficialDto>> ConcederAcesso(int id)
    {
        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Oficial não encontrado.");

        if (!oficial.Inteligencia)
        {
            oficial.Inteligencia = true;
            await _db.SaveChangesAsync();

            RegistrarHistorico(null, EntidadeInteligencia.Permissao, oficial.Id, "CONCESSAO_ACESSO",
                $"Concedeu acesso ao módulo de Inteligência a {oficial.Nome} ({oficial.Patente}).");
            await _db.SaveChangesAsync();
        }

        return Ok(DtoMapper.ParaDto(oficial));
    }

    /// <summary>Revoga a permissão de acesso ao módulo (exclusivo do Comando).</summary>
    [HttpPost("acessos/{id:int}/revogar")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<OficialDto>> RevogarAcesso(int id)
    {
        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Oficial não encontrado.");

        if (oficial.Inteligencia)
        {
            oficial.Inteligencia = false;
            await _db.SaveChangesAsync();

            RegistrarHistorico(null, EntidadeInteligencia.Permissao, oficial.Id, "REVOGACAO_ACESSO",
                $"Revogou o acesso ao módulo de Inteligência de {oficial.Nome} ({oficial.Patente}).");
            await _db.SaveChangesAsync();
        }

        return Ok(DtoMapper.ParaDto(oficial));
    }

    // =============================== Helpers internos ===============================

    private async Task<VinculoDto> ObterVinculo(int organizacaoId, int vinculoId)
    {
        return await _db.InteligenciaVinculos.AsNoTracking()
            .Where(v => v.Id == vinculoId && v.OrganizacaoId == organizacaoId)
            .Select(v => new VinculoDto
            {
                Id = v.Id,
                OrganizacaoId = v.OrganizacaoId,
                DetentoId = v.DetentoId,
                PessoaNome = v.PessoaNome,
                PessoaPassaporte = v.PessoaPassaporte,
                Descricao = v.Descricao,
                OrigemInformacao = v.OrigemInformacao,
                Confiabilidade = v.Confiabilidade,
                Situacao = v.Situacao,
                Observacoes = v.Observacoes,
                RegistradoPorId = v.RegistradoPorId,
                RegistradoPorNome = v.RegistradoPor != null ? v.RegistradoPor.Nome : null,
                CriadoEm = v.CriadoEm,
                AtualizadoEm = v.AtualizadoEm,
            })
            .FirstOrDefaultAsync()
            ?? throw AppException.NaoEncontrado("Vínculo não encontrado.");
    }

    private async Task<AnotacaoDto> ObterAnotacaoDtoAsync(int anotacaoId)
    {
        return await _db.InteligenciaAnotacoes.AsNoTracking()
            .Where(a => a.Id == anotacaoId)
            .Select(a => new AnotacaoDto
            {
                Id = a.Id,
                OrganizacaoId = a.OrganizacaoId,
                Titulo = a.Titulo,
                Conteudo = a.Conteudo,
                AutorId = a.AutorId,
                AutorNome = a.Autor != null ? a.Autor.Nome : null,
                AutorPatente = a.Autor != null ? a.Autor.Patente : null,
                CriadoEm = a.CriadoEm,
                AtualizadoEm = a.AtualizadoEm,
                Editado = a.Editado,
            })
            .FirstOrDefaultAsync()
            ?? throw AppException.NaoEncontrado("Anotação não encontrada.");
    }

    private async Task GarantirOrganizacaoAsync(int id)
    {
        if (!await _db.OrganizacoesInteligencia.AnyAsync(o => o.Id == id))
            throw AppException.NaoEncontrado("Registro não encontrado.");
    }

    private async Task TocarAtualizacao(int organizacaoId)
    {
        var org = await _db.OrganizacoesInteligencia.FirstOrDefaultAsync(o => o.Id == organizacaoId);
        if (org is not null)
            org.AtualizadoEm = DateTime.UtcNow;
    }

    private void RegistrarHistorico(int? organizacaoId, EntidadeInteligencia entidade, int? entidadeId,
        string acao, string detalhe)
    {
        _db.InteligenciaAuditoria.Add(new InteligenciaAuditoria
        {
            OrganizacaoId = organizacaoId,
            Entidade = entidade,
            EntidadeId = entidadeId,
            Acao = acao,
            Detalhe = detalhe,
            OficialId = OperadorId,
            CriadoEm = DateTime.UtcNow,
        });
    }

    private static List<string> LimparCores(List<string>? cores) =>
        cores is null
            ? new List<string>()
            : cores.Where(c => !string.IsNullOrWhiteSpace(c))
                   .Select(c => c.Trim())
                   .Distinct(StringComparer.OrdinalIgnoreCase)
                   .Take(12)
                   .ToList();

    private static (string mime, byte[] bytes) DecodificarDataUrl(string dataUrl)
    {
        var raw = dataUrl?.Trim() ?? string.Empty;
        var mime = "image/png";
        var base64 = raw;

        if (raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
        {
            var commaIdx = raw.IndexOf(',');
            if (commaIdx <= 5)
                throw AppException.Validacao("Formato de imagem inválido.");

            var header = raw[5..commaIdx];
            var semiIdx = header.IndexOf(';');
            mime = (semiIdx > 0 ? header[..semiIdx] : header).ToLowerInvariant();
            base64 = raw[(commaIdx + 1)..];
        }

        if (string.IsNullOrWhiteSpace(base64))
            throw AppException.Validacao("Nenhuma imagem foi recebida.");

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(base64);
        }
        catch (FormatException)
        {
            throw AppException.Validacao("Conteúdo da imagem inválido.");
        }

        return (mime, bytes);
    }
}
