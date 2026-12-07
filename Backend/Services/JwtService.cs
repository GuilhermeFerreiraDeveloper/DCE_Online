using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using DCE.Api.Models;
using Microsoft.IdentityModel.Tokens;

namespace DCE.Api.Services;

/// <summary>Emissão dos tokens JWT dos oficiais autenticados.</summary>
public class JwtService
{
    private readonly IConfiguration _config;

    public JwtService(IConfiguration config) => _config = config;

    /// <summary>
    /// Deriva uma chave HMAC-SHA256 de 256 bits (32 bytes) a partir do segredo configurado.
    /// Segredos com 32 bytes ou mais são usados como estão; segredos curtos são normalizados
    /// via SHA-256. Isso evita o erro "key must be at least 256 bits" que fazia a emissão do
    /// token lançar exceção (HTTP 500) e derrubar o login de contas ATIVAS. A derivação é
    /// determinística, então o mesmo segredo sempre gera a mesma chave.
    /// </summary>
    public static byte[] DerivarChave(string chave)
    {
        var bytes = Encoding.UTF8.GetBytes(chave);
        return bytes.Length >= 32 ? bytes : SHA256.HashData(bytes);
    }

    /// <summary>
    /// Resolve o segredo JWT da MESMA forma na assinatura e na validação do token:
    /// usa <c>Jwt:Key</c>; se estiver vazio ou ainda for o placeholder
    /// "CONFIGURAR...", cai para a variável de ambiente <c>JWT_SECRET</c>.
    /// Garantir a mesma origem evita que o token emitido seja rejeitado (401).
    /// </summary>
    public static string ResolverSegredo(IConfiguration config)
    {
        var key = config["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(key) || key.StartsWith("CONFIGURAR", StringComparison.OrdinalIgnoreCase))
            key = Environment.GetEnvironmentVariable("JWT_SECRET");
        return key ?? string.Empty;
    }

    public string GerarToken(Oficial oficial)
    {
        var key = ResolverSegredo(_config);
        if (string.IsNullOrWhiteSpace(key))
            throw new InvalidOperationException("Jwt:Key (ou JWT_SECRET) não configurada.");

        var credenciais = new SigningCredentials(
            new SymmetricSecurityKey(DerivarChave(key)),
            SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new("uid", oficial.Id.ToString()),
            new("nome", oficial.Nome ?? "Sem Nome"),
            new("passaporte", oficial.Passaporte ?? "0000"),
            new("email", oficial.Email ?? ""),
            new("patente", oficial.Patente ?? "Recruta"),
            new("nivel", oficial.NivelAcesso.ToString()),
            new("recrutador", oficial.Recrutador ? "true" : "false"),
            new("inteligencia", (oficial.Inteligencia || oficial.NivelAcesso == 1) ? "true" : "false"),
        };

        var horas = _config.GetValue<int?>("Jwt:ExpiraHoras") ?? 0;
        var expiracao = horas > 0
            ? DateTime.UtcNow.AddHours(horas)
            : DateTime.UtcNow.AddYears(10);

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expiracao,
            signingCredentials: credenciais);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
