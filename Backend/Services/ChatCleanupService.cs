namespace DCE.Api.Services;

/// <summary>
/// Serviço em segundo plano mantido por compatibilidade.
/// As mensagens do chat são preservadas integralmente no banco de dados.
/// </summary>
public class ChatCleanupService : BackgroundService
{
    private readonly ILogger<ChatCleanupService> _logger;

    public ChatCleanupService(ILogger<ChatCleanupService> logger)
    {
        _logger = logger;
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Chat persistence active — histórico preservado no banco de dados.");
        return Task.CompletedTask;
    }
}
