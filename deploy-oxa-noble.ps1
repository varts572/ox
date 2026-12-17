param(
    [string]$RemoteUrl = "https://github.com/varts572/ox.git",
    [string]$CommitMessage = "chore: siapkan rilis PHKM Oxa Noble PIK 1 & 2",
    [string]$DbUrl = "",
    [string]$DirectUrl = ""
)

$ErrorActionPreference = "Stop"

Write-Host "=== 1. Cek keamanan berkas .env ===" -ForegroundColor Cyan
if (Test-Path ".env") {
    $trackedEnv = git ls-files .env 2>$null
    if ($trackedEnv) {
        Write-Host "Menghapus .env dari index Git (berkas lokal tetap aman)..." -ForegroundColor Yellow
        git rm --cached --ignore-unmatch .env .env.local .env.production
    } else {
        Write-Host "Aman: .env tidak terlacak oleh Git." -ForegroundColor Green
    }
}

Write-Host "=== 2. Push kode ke GitHub ===" -ForegroundColor Cyan
if (-not (Test-Path ".git")) {
    git init
}
git add .
$status = git status --porcelain
if ($status) {
    git commit -m $CommitMessage
} else {
    Write-Host "Tidak ada perubahan baru untuk di-commit." -ForegroundColor DarkGray
}
git branch -M main

$existingRemote = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $existingRemote) {
    git remote set-url origin $RemoteUrl
} else {
    git remote add origin $RemoteUrl
}

git push -u origin main

if ($DbUrl -and $DirectUrl) {
    Write-Host "=== 3. Migrasi & Seed Database Supabase ===" -ForegroundColor Cyan
    $env:DATABASE_URL = $DbUrl
    $env:DIRECT_URL = $DirectUrl
    npx prisma migrate deploy
    npx tsx prisma/seed.ts
} else {
    Write-Host "Lewati migrasi/seed otomatis (karena -DbUrl dan -DirectUrl belum diisi)." -ForegroundColor Yellow
    Write-Host "Contoh menjalankan migrasi & seed:" -ForegroundColor Gray
    Write-Host '  .\deploy-oxa-noble.ps1 -DbUrl "postgresql://..." -DirectUrl "postgresql://..."' -ForegroundColor Gray
}

Write-Host "=== Selesai! Lanjutkan Import repo di vercel.com/new ===" -ForegroundColor Green
