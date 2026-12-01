using MarketplaceERP.API.Services;
using MarketplaceERP.Catalog.Data;
using MarketplaceERP.Core.Data;
using MarketplaceERP.Core.Interfaces;
using MarketplaceERP.Finance.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;
using Xunit;

namespace MarketplaceERP.Finance.Tests;

public sealed class OrdenEvaluacionGateTests
{
    [Fact]
    public async Task GetOptions_FailsClosed_WhenWindowIsMissingDisabledExpiredOrTooLong()
    {
        var connection = "Host=127.0.0.1;Port=5432;Database=postgres;Username=postgres;Password=not-used";
        var finance = new FinanceDbContext(new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(connection).Options);
        var catalog = new CatalogDbContext(new DbContextOptionsBuilder<CatalogDbContext>()
            .UseNpgsql(connection).Options);
        var core = new CoreDbContext(new DbContextOptionsBuilder<CoreDbContext>()
            .UseNpgsql(connection).Options);
        var environment = new Mock<IWebHostEnvironment>();
        environment.SetupGet(x => x.EnvironmentName).Returns("Development");
        var settings = new Dictionary<string, string?>();
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        var service = new OrdenEvaluacionService(
            finance, catalog, core, Mock.Of<IStockService>(), configuration, environment.Object);

        async Task AssertDenied()
        {
            var error = await Assert.ThrowsAsync<EvaluacionOrdenException>(
                () => service.GetOptionsAsync(default));
            Assert.Equal(503, error.StatusCode);
        }

        await AssertDenied();

        configuration["Orders:StagingEvaluation:Enabled"] = "false";
        configuration["Orders:StagingEvaluation:ExpiresAtUtc"] = DateTimeOffset.UtcNow.AddHours(1).ToString("O");
        await AssertDenied();

        configuration["Orders:StagingEvaluation:Enabled"] = "true";
        configuration["Orders:StagingEvaluation:ExpiresAtUtc"] = DateTimeOffset.UtcNow.AddMinutes(-1).ToString("O");
        await AssertDenied();

        configuration["Orders:StagingEvaluation:ExpiresAtUtc"] = DateTimeOffset.UtcNow.AddHours(25).ToString("O");
        await AssertDenied();
    }

    [Fact]
    public async Task GetOptions_FailsClosed_WhenTemporaryWindowIsValidButRuntimeTargetIsNotApproved()
    {
        var connection = "Host=127.0.0.1;Port=5432;Database=postgres;Username=postgres;Password=not-used";
        var finance = new FinanceDbContext(new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(connection).Options);
        var catalog = new CatalogDbContext(new DbContextOptionsBuilder<CatalogDbContext>()
            .UseNpgsql(connection).Options);
        var core = new CoreDbContext(new DbContextOptionsBuilder<CoreDbContext>()
            .UseNpgsql(connection).Options);
        var environment = new Mock<IWebHostEnvironment>();
        environment.SetupGet(x => x.EnvironmentName).Returns("Development");
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["Orders:StagingEvaluation:Enabled"] = "true",
                ["Orders:StagingEvaluation:ExpiresAtUtc"] = DateTimeOffset.UtcNow.AddHours(1).ToString("O"),
                ["Payments:Provider"] = "Disabled"
            }).Build();
        var service = new OrdenEvaluacionService(
            finance, catalog, core, Mock.Of<IStockService>(), configuration, environment.Object);

        var error = await Assert.ThrowsAsync<EvaluacionOrdenException>(
            () => service.GetOptionsAsync(default));
        Assert.Equal(503, error.StatusCode);
    }
}