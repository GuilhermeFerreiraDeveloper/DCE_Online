using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Serialization;
using DCE.Api.Data;
using DCE.Api.Middleware;
using DCE.Api.Models;
using DCE.Api.Models.Dtos;
using DCE.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);
var config = builder.Configuration;

static string ResolverConnectionString(IConfiguration cfg)
{
    var raw = cfg.GetConnectionString("DefaultConnection");
    if (string.IsNullOrWhiteSpace(raw))
        raw = Environment.GetEnvironmentVariable("DATABASE_URL");

    if (string.IsNullOrWhiteSpace(raw))
        throw new InvalidOperationException("ConnectionStrings:DefaultConnection (ou DATABASE_URL) não configurada.");

    if (raw.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
        raw.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
    {
        var uri = new Uri(raw);
        var userInfo = uri.UserInfo.Split(':', 2);
        var username = Uri.UnescapeDataString(userInfo[0]);
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "";
        var database = uri.AbsolutePath.TrimStart('/');
        var port = uri.Port > 0 ? uri.Port : 5432;
        return $"Host={uri.Host};Port={port};Database={database};Username={username};Password={password};SSL Mode=Require;Trust Server Certificate=true;";
    }

    return raw;
}

// --------------------------- Banco de dados (Npgsql) ---------------------------
var connectionString = ResolverConnectionString(config);
builder.Services.AddDbContext<DceDbContext>(options =>
    options.UseNpgsql(connectionString));

// ------------------------------- Controladores --------------------------------
builder.Services.AddControllers().AddJsonOptions(o =>
{
    // Enums trafegam como SCREAMING_SNAKE_CASE (ex.: EM_CUSTODIA), espelhando o frontend.
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseUpper));
    o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    o.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

// Respostas de validação no envelope de erro padrão.
builder.Services.Configure<ApiBehaviorOptions>(o =>
{
    o.InvalidModelStateResponseFactory = context =>
    {
        var mensagem = context.ModelState.Values
            .SelectMany(v => v.Errors)
            .Select(e => e.ErrorMessage)
            .FirstOrDefault(m => !string.IsNullOrWhiteSpace(m)) ?? "Dados inválidos.";

        return new ObjectResult(new ApiErrorResponse
        {
            Erro = "VALIDACAO",
            Mensagem = mensagem,
            StatusCode = StatusCodes.Status400BadRequest,
        })
        { StatusCode = StatusCodes.Status400BadRequest };
    };
});

// --------------------------------- Serviços -----------------------------------
builder.Services.AddScoped<JwtService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<AuditoriaService>();
builder.Services.AddScoped<DetentoService>();
builder.Services.AddHostedService<ChatCleanupService>();

// ------------------------------ Autenticação JWT ------------------------------
// Mesma origem/derivação da chave usada por JwtService.GerarToken, para que o
// token emitido no login seja sempre aceito na validação.
var jwtKey = JwtService.ResolverSegredo(config);
if (string.IsNullOrWhiteSpace(jwtKey))
    throw new InvalidOperationException("Jwt:Key (ou JWT_SECRET) não configurada.");

var jwtIssuer = config["Jwt:Issuer"] ?? "DCE.Api";
var jwtAudience = config["Jwt:Audience"] ?? "DCE.Frontend";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(JwtService.DerivarChave(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            NameClaimType = "nome",
            RoleClaimType = "nivel",
        };

        // Garante revogação imediata se a conta for bloqueada/excluída e sincroniza o nível atual do banco.
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var uidRaw = context.Principal?.FindFirst("uid")?.Value;
                if (!int.TryParse(uidRaw, out var uid))
                {
                    context.Fail("Token inválido.");
                    return;
                }

                try
                {
                    var db = context.HttpContext.RequestServices.GetRequiredService<DceDbContext>();
                    var oficial = await db.Oficiais.AsNoTracking().FirstOrDefaultAsync(o => o.Id == uid);

                    if (oficial is null || oficial.StatusConta != StatusConta.Ativo)
                    {
                        context.Fail("Conta bloqueada, pendente ou inexistente.");
                        return;
                    }

                    if (context.Principal?.Identity is ClaimsIdentity identity)
                    {
                        void AtualizarClaim(string tipo, string valor)
                        {
                            var existente = identity.FindFirst(tipo);
                            if (existente is not null) identity.RemoveClaim(existente);
                            identity.AddClaim(new Claim(tipo, valor));
                        }

                        AtualizarClaim("nivel", oficial.NivelAcesso.ToString());
                        AtualizarClaim("patente", oficial.Patente);
                        AtualizarClaim("nome", oficial.Nome);
                        AtualizarClaim("recrutador", oficial.Recrutador ? "true" : "false");
                        AtualizarClaim("inteligencia", (oficial.Inteligencia || oficial.NivelAcesso == 1) ? "true" : "false");
                    }
                }
                catch (Exception ex)
                {
                    // Banco temporariamente indisponível (ex.: cold start do Neon): não derruba
                    // a sessão de um oficial já autenticado por uma oscilação de conexão.
                    // As claims assinadas do próprio token seguem válidas para autorização.
                    context.HttpContext.RequestServices
                        .GetRequiredService<ILoggerFactory>()
                        .CreateLogger("Jwt")
                        .LogWarning(ex, "Falha ao revalidar o oficial {Uid} no banco; mantendo o token atual.", uidRaw);
                }
            },
        };
    });

// --------------------------- RBAC por nível de acesso --------------------------
builder.Services.AddAuthorization(options =>
{
    // Nível 1 — Comando / Staff: acesso total.
    options.AddPolicy("Comando", p => p.RequireAuthenticatedUser().RequireClaim("nivel", "1"));
    // Níveis 1 e 2 — Oficialidade e Supervisão.
    options.AddPolicy("Oficialidade", p => p.RequireAuthenticatedUser().RequireClaim("nivel", "1", "2"));
    // Níveis 1, 2 e 3 — qualquer oficial autenticado.
    options.AddPolicy("Operacional", p => p.RequireAuthenticatedUser().RequireClaim("nivel", "1", "2", "3"));
    // Recrutamento — Comando (Nível 1) ou oficiais com a permissão extra de recrutador.
    options.AddPolicy("Recrutamento", p => p.RequireAuthenticatedUser().RequireAssertion(ctx =>
        ctx.User.HasClaim("nivel", "1") || ctx.User.HasClaim("recrutador", "true")));
    // Inteligência — Comando (Nível 1) ou oficiais com a permissão extra de inteligência.
    // Setores ALPHA/NEXUS também dependem de autorização administrativa (concessão explícita).
    options.AddPolicy("Inteligencia", p => p.RequireAuthenticatedUser().RequireAssertion(ctx =>
        ctx.User.HasClaim("nivel", "1") || ctx.User.HasClaim("inteligencia", "true")));
});

// ----------------------------- Health check ---------------------------------
// Endpoint público para diagnosticar se o serviço está no ar (Render/Neon).
builder.Services.AddHealthChecks();

// ------------------------------------ CORS ------------------------------------
var origens = config.GetSection("Cors:Origens").Get<string[]>();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
{
    if (origens is { Length: > 0 })
        policy.WithOrigins(origens).AllowAnyHeader().AllowAnyMethod();
    else
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
}));

// ------------------------------ Swagger / OpenAPI ----------------------------
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "DCE API — Departamento de Custódia do Estado",
        Version = "v1",
        Description = "API REST para gestão de fichas criminais, oficiais e disciplina (RBAC + JWT).",
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Informe o token no formato: Bearer {seu_token}",
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" },
            },
            Array.Empty<string>()
        },
    });
});

var app = builder.Build();

// --------------------------------- Pipeline ----------------------------------
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment() || config.GetValue("Swagger:Enabled", false))
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "DCE API v1");
    });
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapHealthChecks("/api/health");
app.MapControllers();

// --------------------- Migração / seed (idempotente no boot) -----------------
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Startup");
    var db = scope.ServiceProvider.GetRequiredService<DceDbContext>();

    try
    {
        if (config.GetValue("Database:AutoMigrate", true))
        {
            if (db.Database.GetMigrations().Any())
                db.Database.Migrate();

            SchemaMigrator.EnsureSchema(db);
        }

        if (config.GetValue("Database:AutoSeed", true))
            DbSeeder.Seed(db);
    }
    catch (Exception ex)
    {
        logger.LogWarning(ex,
            "Não foi possível conectar ao banco para migração/seed. " +
            "Verifique ConnectionStrings:DefaultConnection ou DATABASE_URL.");
    }
}

app.Run();
