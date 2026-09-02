# StudyMate AI - Clean Startup Script
# Run this every session: .\start.ps1

Write-Host "=== StudyMate AI Startup ===" -ForegroundColor Cyan

# Kill anything on port 8000 (Django)
Write-Host "> Clearing port 8000..." -ForegroundColor Yellow
$pids8000 = (netstat -ano | Select-String ":8000.*LISTENING") -replace '.*LISTENING\s+', '' | Sort-Object -Unique
foreach ($p in $pids8000) {
    if ($p -match '^\d+$') {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
        Write-Host "  Killed PID $p" -ForegroundColor Gray
    }
}

# Kill anything on port 5173 (Vite)
Write-Host "> Clearing port 5173..." -ForegroundColor Yellow
$pids5173 = (netstat -ano | Select-String ":5173.*LISTENING") -replace '.*LISTENING\s+', '' | Sort-Object -Unique
foreach ($p in $pids5173) {
    if ($p -match '^\d+$') {
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
        Write-Host "  Killed PID $p" -ForegroundColor Gray
    }
}

Start-Sleep -Seconds 1

# Start FastAPI backend in a new window
Write-Host "> Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\Users\Harish S\StudyMate AI\backend'; ..\venv\Scripts\Activate.ps1; uvicorn main:app --reload --port 8000"


Start-Sleep -Seconds 2

# Start Vite frontend in a new window
Write-Host "> Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'c:\Users\Harish S\StudyMate AI\frontend'; npm run dev"

Write-Host ""
Write-Host "=== Both servers launched! ===" -ForegroundColor Cyan
Write-Host "  Backend : http://localhost:8000" -ForegroundColor White
Write-Host "  Frontend: http://localhost:5173" -ForegroundColor White
