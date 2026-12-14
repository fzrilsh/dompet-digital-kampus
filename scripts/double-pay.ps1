param(
  [string]$BaseUrl = "http://localhost:3000",
  [string]$Username = "andi",
  [string]$Password = "User123!",
  [string]$Recipient = "kantin",
  [int]$Amount = 15000
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Net.Http

$loginBody = @{ username = $Username; password = $Password } | ConvertTo-Json
$token = (Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/auth/login" -ContentType "application/json" -Body $loginBody).accessToken
$headers = @{ Authorization = "Bearer $token" }

$recipients = @(Invoke-RestMethod -Uri "$BaseUrl/api/me/recipients?search=$Recipient" -Headers $headers)
$recipientUser = $recipients | ForEach-Object { $_ } | Where-Object { $_.username -eq $Recipient } | Select-Object -First 1
if (-not $recipientUser) {
  throw "Penerima $Recipient tidak ditemukan."
}

function Get-Balance {
  (Invoke-RestMethod -Uri "$BaseUrl/api/me/wallet" -Headers $headers).balance
}

$balanceBefore = Get-Balance
$key = [guid]::NewGuid().ToString()
$body = @{ recipientUserId = $recipientUser.id; amount = $Amount; note = "Demo double pay" } | ConvertTo-Json

Write-Host "Login sebagai $Username, kirim $Amount ke $Recipient"
Write-Host "Saldo awal       : $balanceBefore"
Write-Host "Idempotency-Key  : $key"
Write-Host "Mengirim 2 request bersamaan dengan key yang sama..."

$client = New-Object System.Net.Http.HttpClient
$client.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $token)

$tasks = [System.Threading.Tasks.Task[]](1..2 | ForEach-Object {
  $request = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Post, "$BaseUrl/api/me/transfers")
  $request.Headers.Add("Idempotency-Key", $key)
  $request.Content = New-Object System.Net.Http.StringContent($body, [System.Text.Encoding]::UTF8, "application/json")
  $client.SendAsync($request)
})
[System.Threading.Tasks.Task]::WaitAll($tasks)

for ($i = 0; $i -lt $tasks.Length; $i++) {
  $response = $tasks[$i].Result
  $replayed = $response.Headers.Contains("Idempotent-Replayed")
  $result = $response.Content.ReadAsStringAsync().Result | ConvertFrom-Json
  Write-Host ("Request {0}: HTTP {1}, Idempotent-Replayed: {2}, transactionId: {3}" -f ($i + 1), [int]$response.StatusCode, $replayed, $result.transactionId)
}
$client.Dispose()

$balanceAfter = Get-Balance
Write-Host "Saldo akhir      : $balanceAfter"
Write-Host "Saldo berkurang  : $($balanceBefore - $balanceAfter) (harusnya $Amount, sekali saja)"
