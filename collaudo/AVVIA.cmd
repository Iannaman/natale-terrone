@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
title StageBrio - Collaudo Alpha 7.1
set "PYTHONUTF8=1"
set "PYTHONPATH="
set "PYTHONHOME="
set "PYTHONDONTWRITEBYTECODE=1"
set "P=.ambiente\Scripts\python.exe"
if not exist "dist\index.html" goto :estrai
if not exist "avvia.py" goto :estrai
if not exist "tests\test_browser.py" goto :estrai
echo.
echo   STAGEBRIO   /   11.0 ALPHA 7.1
echo   Collaudo locale di Regia e proiezione
echo.
set "SALA="
set "COMPLETO="
if /i "%~1"=="SALA" set "SALA=--sala"
if /i "%~1"=="SALA" goto :app
if /i "%~1"=="COLLAUDO" set "COMPLETO=1"
if /i "%~1"=="COLLAUDO" goto :quick
if /i "%~1"=="STAGEBRIO" goto :app
if /i "%~1"=="OSPITE" goto :guest
if /i "%~1"=="AVVII" goto :avvii
if /i "%~1"=="RAPIDO" goto :quick
if /i "%~1"=="NOTTE" goto :overnight
echo   1   Rapido       53 test + ZIP +  2 minuti di serata
echo   2   Standard     53 test + ZIP + 30 minuti di serata
echo   3   Resistenza   53 test + ZIP +  8 ore di serata
echo   4   Solo i 53 test funzionali
echo   5   Solo serata di 5 minuti con webcam e microfono REALI
echo   6   Rigenera il rapporto dell'ultima esecuzione
echo   7   Verifica 20 avvii con regia in profili puliti
echo   8   Solo Live Guest - 12 prove simulate
echo   0   Esci
echo.
echo   Le prove 1-4 usano dispositivi simulati.
echo   Per le prove lunghe usa l'alimentatore e lascia aperto il coperchio.
echo.
choice /C 123456780 /N /M "Scegli una voce [1-8, 0] "
set "M=%errorlevel%"
if %M% GEQ 9 goto :fine
if "%M%"=="8" goto :guest
if %M% LEQ 0 goto :fine
set "OPTIONS=--minuti 2"
if "%M%"=="2" set "OPTIONS=--minuti 30"
if "%M%"=="3" set "OPTIONS=--minuti 480"
if "%M%"=="4" set "OPTIONS=--solo suite"
if "%M%"=="5" set "OPTIONS=--solo serata --minuti 5 --reale"
set "FPS=30"
if "%M%"=="7" set "OPTIONS=--solo avvii"
if "%M%"=="7" goto :prepare
if "%M%"=="4" goto :prepare
if "%M%"=="6" goto :prepare
choice /C 123 /N /M "Grafica   [1] 24 fps   [2] 30 fps consigliato   [3] 60 fps "
if errorlevel 4 goto :fine
if errorlevel 3 set "FPS=60"
if not errorlevel 2 set "FPS=24"
goto :prepare
:app
set "M=app"
goto :prepare
:guest
set "M=8"
set "FPS=30"
set "OPTIONS=--solo guest"
goto :prepare
:avvii
set "M=7"
set "FPS=30"
set "OPTIONS=--solo avvii"
goto :prepare
:quick
set "M=1"
set "OPTIONS=--minuti 2"
set "FPS=30"
goto :prepare
:overnight
set "M=3"
set "OPTIONS=--minuti 480"
set "FPS=30"
:prepare
if exist "%P%" goto :deps
echo Preparo un ambiente locale dedicato alle prove.
py -3.12 -c "import venv" >nul 2>nul
if not errorlevel 1 goto :py312
py -3 -c "import sys,venv;sys.exit(not ((3,10) <= sys.version_info[:2] <= (3,13)))" >nul 2>nul
if not errorlevel 1 goto :py
where python.exe >nul 2>nul
if errorlevel 1 goto :install
python -c "import sys,venv;sys.exit(not ((3,10) <= sys.version_info[:2] <= (3,13)))" >nul 2>nul
if errorlevel 1 goto :install
python -m venv .ambiente
if errorlevel 1 goto :pythonHelp
goto :deps
:install
where winget.exe >nul 2>nul
if errorlevel 1 goto :pythonHelp
echo Serve Python 3.12. Puoi installarlo per il tuo utente tramite WinGet.
choice /C SN /N /M "Vuoi procedere con l'installazione di Python? [S/N] "
if errorlevel 2 goto :pythonHelp
winget install --id Python.Python.3.12 --exact --source winget --scope user
if errorlevel 1 goto :pythonHelp
if not exist "%LocalAppData%\Programs\Python\Python312\python.exe" goto :py312
"%LocalAppData%\Programs\Python\Python312\python.exe" -m venv .ambiente
if errorlevel 1 goto :pythonHelp
goto :deps
:py312
py -3.12 -m venv .ambiente
if errorlevel 1 goto :pythonHelp
goto :deps
:py
py -3 -m venv .ambiente
if errorlevel 1 goto :pythonHelp
:deps
if "%M%"=="app" goto :serve
if "%M%"=="6" goto :report
"%P%" -c "import importlib.metadata as m,psutil,playwright.sync_api,sys;sys.exit(m.version('playwright')!='1.56.0' or m.version('psutil')!='7.0.0')" >nul 2>nul
if not errorlevel 1 goto :start
echo Al primo uso scarico i pacchetti Python da PyPI nell'ambiente locale.
"%P%" -m pip install --disable-pip-version-check --only-binary=:all: -r requirements.txt
if errorlevel 1 goto :depsHelp
:start
echo Inizio. Mantieni aperte le finestre fino al rapporto. Ctrl+C per fermare.
"%P%" avvia.py %OPTIONS% --profilo %FPS%
if errorlevel 1 goto :fail
if defined COMPLETO set "SALA=--sala"
if defined COMPLETO goto :serve
echo Prove completate. Leggi anche gli eventuali avvisi nel rapporto.
goto :pause
:serve
"%P%" stagebrio.py %SALA%
if errorlevel 1 goto :pause
goto :fine
:report
if not exist "Risultati\" goto :fail
"%P%" rapporto.py
if errorlevel 1 goto :fail
echo Rapporto rigenerato nella cartella piu recente.
start "" explorer.exe "%CD%\Risultati"
goto :pause
:estrai
echo Estrai tutto lo ZIP in una cartella locale e riprova.
goto :pause
:pythonHelp
echo Installa Python 3.12 per Windows da https://www.python.org/downloads/windows/
echo Poi riapri AVVIA.cmd. Se hai appena installato Python, prova prima a riaprire AVVIA.cmd.
goto :pause
:depsHelp
echo Verifica la connessione a PyPI e riprova. Consulta LEGGIMI.txt.
goto :pause
:fail
echo Prova non completata oppure con errori. Controlla i log in Risultati.
:pause
pause
:fine
popd
endlocal
