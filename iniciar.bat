@echo off
rem Abre o jogo num servidor local (necessario para o navegador ler o projeto.json).
cd /d "%~dp0"
echo Servidor em http://localhost:8000  (feche esta janela para parar)
start "" http://localhost:8000/index.html
python -m http.server 8000 || py -m http.server 8000 || npx --yes http-server -p 8000
pause
