
@echo off
chcp 65001 >nul
setlocal

REM Se placer dans le dossier contenant le script .bat
cd /d "%~dp0"

echo ---------------------------------------------------
echo GENERATEUR D'INDEX D'IMAGES (JSON)
echo ---------------------------------------------------
echo.
echo Ce script va scanner le dossier courant :
echo "%CD%"
echo.

set "psScript=%temp%\generate_images_json_%random%.ps1"
if exist "%psScript%" del "%psScript%"

echo $path = Get-Location >> "%psScript%"
echo $shell = New-Object -ComObject Shell.Application >> "%psScript%"
echo $folder = $shell.Namespace($path.Path) >> "%psScript%"
echo. >> "%psScript%"
echo # Ajout d'un wildcard pour que -Include fonctionne correctement sur le contenu >> "%psScript%"
echo $searchPath = Join-Path -Path $path.Path -ChildPath "*" >> "%psScript%"
echo $images = Get-ChildItem -Path $searchPath -Include *.jpg,*.jpeg,*.png,*.gif,*.webp -File >> "%psScript%"
echo $outputList = @() >> "%psScript%"
echo. >> "%psScript%"
echo Write-Host "Analyse des images en cours..." >> "%psScript%"
echo. >> "%psScript%"
echo foreach ($img in $images) { >> "%psScript%"
echo     $shFile = $folder.ParseName($img.Name) >> "%psScript%"
echo     # 18 correspond generalement aux 'Mots-cles' ou 'Tags' sous Windows 10/11 >> "%psScript%"
echo     $tagsString = $folder.GetDetailsOf($shFile, 18) >> "%psScript%"
echo. >> "%psScript%"
echo     if ([string]::IsNullOrWhiteSpace($tagsString)) { >> "%psScript%"
echo         $tagsString = "" >> "%psScript%"
echo     } >> "%psScript%"
echo. >> "%psScript%"
echo     # Windows separe les tags par des point-virgules, on remplace par des virgules comme demande >> "%psScript%"
echo     $formattedTags = $tagsString -replace "; ", "," >> "%psScript%"
echo     $formattedTags = $formattedTags -replace ";", "," >> "%psScript%"
echo. >> "%psScript%"
echo     $obj = [PSCustomObject]@{ >> "%psScript%"
echo         tags = @($formattedTags) >> "%psScript%"
echo         name = $img.BaseName >> "%psScript%"
echo         file = $img.Name >> "%psScript%"
echo     } >> "%psScript%"
echo. >> "%psScript%"
echo     $outputList += $obj >> "%psScript%"
echo     Write-Host " - Traite : " $img.Name >> "%psScript%"
echo } >> "%psScript%"
echo. >> "%psScript%"
echo $jsonContent = $outputList ^| ConvertTo-Json -Depth 2 >> "%psScript%"
echo. >> "%psScript%"
echo # Gestion du cas ou la liste est vide (PowerShell retourne null) >> "%psScript%"
echo if ($null -eq $jsonContent) { >> "%psScript%"
echo     "[]" ^| Out-File -FilePath "images_index.json" -Encoding utf8 >> "%psScript%"
echo } else { >> "%psScript%"
echo     $jsonContent ^| Out-File -FilePath "images_index.json" -Encoding utf8 >> "%psScript%"
echo } >> "%psScript%"
echo. >> "%psScript%"
echo Write-Host "Fichier images_index.json genere avec succes dans $path !" -ForegroundColor Green >> "%psScript%"

REM Execution du script PowerShell
PowerShell -NoProfile -ExecutionPolicy Bypass -File "%psScript%"

REM Nettoyage
if exist "%psScript%" del "%psScript%"

echo.
echo Appuyez sur une touche pour fermer...
pause >nul
