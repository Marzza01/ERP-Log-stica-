using MarketplaceERP.Finance.DesignTime;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Xunit;

namespace MarketplaceERP.Finance.Tests;

public sealed class FinanceDesignTimeHistoryTests
{
    [Fact]
    public void DesignTimeFactory_UsesFinanceMigrationHistory_WithoutOpeningDatabase()
    {
        using var context = new FinanceDbContextFactory().CreateDbContext([]);
        var history = context.GetService<IHistoryRepository>();
        var sql = history.GetInsertScript(new HistoryRow("F672_test_only", "8.0.0"));
        Assert.Contains("finance.\"__EFMigrationsHistory\"", sql);
    }
}