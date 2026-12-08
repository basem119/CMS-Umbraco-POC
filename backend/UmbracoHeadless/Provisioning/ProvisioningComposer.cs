using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;

namespace UmbracoHeadless.Provisioning;

/// <summary>
/// Registers the POC provisioning. When "Provisioning:Enabled" is true (Development only by default),
/// the schema and sample content are created the first time Umbraco starts in the Run state.
/// </summary>
public sealed class ProvisioningComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.AddTransient<CmsSchemaProvisioner>();
        builder.Services.AddTransient<SampleContentProvisioner>();
        builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, ProvisioningHandler>();
    }
}

public sealed class ProvisioningHandler(
    IRuntimeState runtimeState,
    IConfiguration configuration,
    CmsSchemaProvisioner schemaProvisioner,
    SampleContentProvisioner contentProvisioner,
    ILogger<ProvisioningHandler> logger)
    : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    public async Task HandleAsync(UmbracoApplicationStartedNotification notification, CancellationToken cancellationToken)
    {
        if (!configuration.GetValue<bool>("Provisioning:Enabled"))
        {
            return;
        }

        if (runtimeState.Level != RuntimeLevel.Run)
        {
            logger.LogWarning("Provisioning skipped: Umbraco runtime level is {Level}. Complete the install and restart.", runtimeState.Level);
            return;
        }

        try
        {
            await schemaProvisioner.EnsureSchemaAsync();
            contentProvisioner.EnsureSampleContent();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Provisioning failed");
        }
    }
}
