@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ================================================
echo   台股動能選股 - 每日資料更新
echo   請於收盤後 (15:00 之後) 執行
echo ================================================
echo.

:: 永豐金 Shioaji API 憑證
set SJ_API_KEY=GLM9UrCC3UPcWAZka3Pm9zTTNExdxPdxpFCNjkkTJt3F
set SJ_SECRET_KEY=33ZcK9j5FdzWdP596KbMgBp9yZz7DTGLzimZbwdE96Ez

:: 確認 Python 是否安裝
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [錯誤] 找不到 Python，請先安裝：https://www.python.org
    echo        安裝時請勾選 "Add Python to PATH"
    pause
    exit /b 1
)

echo Python 版本：
python --version
echo.
echo 正在連線永豐金並抓取台股資料...
echo.

python scripts\fetch_stocks.py --api-key "%SJ_API_KEY%" --secret-key "%SJ_SECRET_KEY%"

if %errorlevel% equ 0 (
    echo.
    echo 資料更新成功！
    echo    資料已儲存到 public\data\stocks.json
    echo    請刷新瀏覽器以查看最新資料。
) else (
    echo.
    echo [錯誤] 資料更新失敗，請檢查 API Key 或網路連線。
)

echo.
echo ================================================
pause
