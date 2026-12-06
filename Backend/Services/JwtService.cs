using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using DCE.Api.Models;
using Microsoft.IdentityModel.Tokens;

namespace DCE.Api.Services;

/// <summary>Emissão dos tokens JWT dos oficiais autenticados.</summary>
public class JwtService
{
    private readonly IConfiguration _config;

    public JwtService(IConfiguration config) => _config = config;

    public string GerarToken(Oficial oficial)
    {
        var key = _config["Jwt:Key"]
            ?? throw new InvalidOperationException("Jwt:Key não configurada em appsettings.");

        var credenciais = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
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
