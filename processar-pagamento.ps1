# Script PowerShell para processar pagamento manualmente
# Uso: .\processar-pagamento.ps1 -PaymentId "132406854756"

param(
    [Parameter(Mandatory=$true)]
    [string]$PaymentId
)

$uri = "https://psicologia-back2025.onrender.com/api/mercadopago/processar-pagamento"
$body = @{
    paymentId = $PaymentId
} | ConvertTo-Json

Write-Host "🔧 Processando pagamento: $PaymentId" -ForegroundColor Cyan
Write-Host "📤 Enviando requisição..." -ForegroundColor Yellow

try {
    $response = Invoke-RestMethod -Uri $uri -Method POST -Body $body -ContentType "application/json"
    
    if ($response.success) {
        Write-Host "✅ Pagamento processado com sucesso!" -ForegroundColor Green
        Write-Host "📧 Email enviado para: $($response.data.user.email)" -ForegroundColor Green
        Write-Host "👤 Usuário: $($response.data.user.name)" -ForegroundColor Green
        Write-Host "💰 Valor: R$ $($response.data.payment.amount)" -ForegroundColor Green
        Write-Host ""
        Write-Host "Resposta completa:" -ForegroundColor Cyan
        $response | ConvertTo-Json -Depth 10
    } else {
        Write-Host "❌ Erro ao processar pagamento:" -ForegroundColor Red
        Write-Host $response.message -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Erro na requisição:" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    
    if ($_.ErrorDetails.Message) {
        Write-Host "Detalhes:" -ForegroundColor Yellow
        Write-Host $_.ErrorDetails.Message -ForegroundColor Yellow
    }
}

