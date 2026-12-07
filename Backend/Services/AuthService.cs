using DCE.Api.Data;
using DCE.Api.Exceptions;
using DCE.Api.Models;
using DCE.Api.Models.Dtos;
using Microsoft.EntityFrameworkCore;

namespace DCE.Api.Services;

/// <summary>Regras de autenticação, cadastro e consulta do oficial logado.</summary>
public class AuthService
{
    private readonly DceDbContext _db;
    private readonly JwtService _jwt;

    public AuthService(DceDbContext db, JwtService jwt)
    {
        _db = db;
        _jwt = jwt;
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest req)
    {
        var ident = req.Identificador.Trim();
        var identLower = ident.ToLowerInvariant();

        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas)
                .ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Passaporte == ident || o.Email.ToLower() == identLower);

        // Mesma mensagem para usuário inexistente e senha errada (evita enumeração de contas).
        if (oficial is null || !BCrypt.Net.BCrypt.Verify(req.Senha, oficial.SenhaHash))
            throw AppException.NaoAutorizado("Credenciais inválidas. Verifique os dados informados.");

        if (oficial.StatusConta == StatusConta.Pendente)
            throw new AppException("Sua conta ainda está PENDENTE de aprovação pelo Comando.", 403, "CONTA_PENDENTE");

        if (oficial.StatusConta == StatusConta.Bloqueado)
            throw new AppException("Sua conta está BLOQUEADA. Procure o Comando do DCE.", 403, "CONTA_BLOQUEADA");

        // A conta está ATIVA: gera o token. Qualquer falha aqui (ex.: segredo JWT inválido
        // ou curto demais) devolve o motivo exato para a janela de erro do login, em vez de
        // um genérico "erro interno" que escondia a causa.
        string token;
        try
        {
            token = _jwt.GerarToken(oficial);
        }
        catch (Exception ex)
        {
            throw new AppException(
                $"A conta está ativa, mas não foi possível emitir o token de acesso: {ex.Message}",
                500,
                "LOGIN_FALHA");
        }

        return new LoginResponse
        {
            Token = token,
            Oficial = DtoMapper.ParaDto(oficial),
        };
    }

    public async Task<OkResponse> RegisterAsync(RegisterRequest req)
    {
        var passaporte = req.Passaporte.Trim();
        var email = req.Email.Trim().ToLowerInvariant();

        if (await _db.Oficiais.AnyAsync(o => o.Passaporte == passaporte))
            throw AppException.Conflito("Já existe uma solicitação com este Passaporte.");

        if (await _db.Oficiais.AnyAsync(o => o.Email.ToLower() == email))
            throw AppException.Conflito("Já existe uma solicitação com este E-mail.");

        if (!Departamentos.EhValido(req.Departamento))
            throw AppException.Validacao("Departamento inválido.");

        _db.Oficiais.Add(new Oficial
        {
            Passaporte = passaporte,
            Nome = req.Nome.Trim(),
            Email = email,
            SenhaHash = BCrypt.Net.BCrypt.HashPassword(req.Senha),
            Patente = "Recruta",
            Departamento = req.Departamento.Trim(),
            NivelAcesso = 3,
            StatusConta = StatusConta.Pendente,
        });

        await _db.SaveChangesAsync();
        return new OkResponse();
    }

    public async Task RecrutarAsync(RecrutamentoDto dto)
    {
        var passaporte = dto.Passaporte.Trim();
        var email = dto.Email.Trim().ToLowerInvariant();

        if (await _db.Oficiais.AnyAsync(o => o.Passaporte == passaporte))
            throw AppException.Conflito("Já existe uma candidatura ou oficial com este Passaporte.");

        if (await _db.Oficiais.AnyAsync(o => o.Email.ToLower() == email))
            throw AppException.Conflito("Já existe uma candidatura ou oficial com este E-mail.");

        _db.Oficiais.Add(new Oficial
        {
            Passaporte = passaporte,
            Nome = dto.Nome.Trim(),
            Email = email,
            RespostasEdital = dto.RespostasEdital.Trim(),
            DivisaoPretendida = dto.DivisaoPretendida.Trim(),
            SenhaHash = BCrypt.Net.BCrypt.HashPassword(dto.Senha),
            Patente = "Recruta",
            Departamento = Departamentos.SetorPadraoNovatos,
            NivelAcesso = 3,
            StatusConta = StatusConta.Pendente,
            CriadoEm = DateTime.UtcNow,
        });

        await _db.SaveChangesAsync();
    }

    public async Task<OficialDto?> MeAsync(int oficialId)
    {
        var oficial = await _db.Oficiais
            .AsNoTracking()
            .Include(o => o.Medalhas)
                .ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == oficialId);

        return oficial is null ? null : DtoMapper.ParaDto(oficial);
    }

    /// <summary>Troca a senha do próprio oficial validando a senha atual.</summary>
    public async Task AlterarSenhaAsync(int oficialId, AlterarSenhaRequest req)
    {
        var oficial = await _db.Oficiais.FindAsync(oficialId)
            ?? throw AppException.NaoEncontrado("Oficial não encontrado.");

        if (!BCrypt.Net.BCrypt.Verify(req.SenhaAtual, oficial.SenhaHash))
            throw AppException.Validacao("A senha atual está incorreta.");

        if (req.SenhaAtual == req.NovaSenha)
            throw AppException.Validacao("A nova senha deve ser diferente da atual.");

        oficial.SenhaHash = BCrypt.Net.BCrypt.HashPassword(req.NovaSenha);
        await _db.SaveChangesAsync();
    }

    /// <summary>Atualiza o próprio perfil (foto de rosto). Vazio remove a foto.</summary>
    public async Task<OficialDto> AtualizarPerfilAsync(int oficialId, AtualizarPerfilRequest req)
    {
        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas)
                .ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == oficialId)
            ?? throw AppException.NaoEncontrado("Oficial não encontrado.");

        oficial.FotoUrl = string.IsNullOrWhiteSpace(req.FotoUrl) ? null : req.FotoUrl.Trim();
        await _db.SaveChangesAsync();

        return DtoMapper.ParaDto(oficial);
    }
}
