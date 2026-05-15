@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ================================================
echo   台股動能選股 - 啟動網站
echo ================================================
echo.

:: 確認 Node.js 是否安裝
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [錯誤] 找不到 Node.js，請先安裝：https://nodejs.org
    pause
    exit /b 1
)

echo Node.js 版本：
node -v
echo.

:: 確認 node_modules 是否存在，若無則先安裝
if not exist "node_modules\" (
    echo 第一次執行，正在安裝套件，請稍候...
    npm install
    echo.
)

echo 正在啟動網站，請稍候...
echo.
echo    網址：http://localhost:3000
echo    關閉此視窗即可停止伺服器
echo.
echo ================================================
echo.

:: 延遲 3 秒後開啟瀏覽器
start "" cmd /c "timeout /t 3 >nul && start http://localhost:3000"

:: 啟動 Next.js
npm run dev
