using Microsoft.AspNetCore.Diagnostics;
using SinemaOtomasyon.Endpoints;
using SinemaOtomasyon.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = null;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});

builder.Services.AddSingleton<DbConnectionManager>();
builder.Services.AddScoped<SinemaRepository>();

var app = builder.Build();

app.UseExceptionHandler(errApp =>
{
    errApp.Run(async context =>
    {
        var ex = context.Features.Get<IExceptionHandlerFeature>()?.Error;
        context.Response.ContentType = "application/json; charset=utf-8";
        context.Response.StatusCode = ex is InvalidOperationException ? StatusCodes.Status400BadRequest : StatusCodes.Status500InternalServerError;
        await context.Response.WriteAsJsonAsync(new
        {
            Error = ex?.Message ?? "Beklenmeyen bir sunucu hatası oluştu."
        });
    });
});

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/admin", (IWebHostEnvironment env) =>
{
    var path = Path.Combine(env.WebRootPath, "admin.html");
    return Results.File(path, "text/html; charset=utf-8");
});

app.MapPublicEndpoints();
app.MapAdminEndpoints();

app.Run();