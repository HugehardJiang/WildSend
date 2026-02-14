<?php
// Send Installation Wizard
error_reporting(E_ALL);
ini_set('display_errors', 0); // Hide errors to prevent JSON breakage

$configFile = __DIR__ . '/config.php';
$sampleConfigFile = __DIR__ . '/config.sample.php';
$schemaFile = __DIR__ . '/schema.sql';

// Helper to send JSON response
function jsonResponse($status, $message = '')
{
    header('Content-Type: application/json');
    echo json_encode(['status' => $status, 'message' => $message]);
    exit;
}

// 1. Check if already installed
if (file_exists($configFile)) {
    // If config exists, try to connect to verify it's valid
    require $configFile;
    try {
        // Connection test usually handled in config.php, but if we are here, config exists.
        // For safety, just redirect to index or show "Already Installed"
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            jsonResponse('error', 'System is already installed. Delete config.php to reinstall.');
        }
        die("System is already installed. Please delete config.php if you want to reinstall. <a href='index.php'>Go to Home</a>");
    } catch (Exception $e) {
        // Config exists but invalid? Allow reinstall
    }
}

// 2. Handle POST Actions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    if ($action === 'install') {
        $host = $_POST['db_host'] ?? 'localhost';
        $name = $_POST['db_name'] ?? 'send';
        $user = $_POST['db_user'] ?? 'root';
        $pass = $_POST['db_pass'] ?? '';

        try {
            // 2.1 Test Connection
            $pdo = new PDO("mysql:host=$host;charset=utf8mb4", $user, $pass);
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

            // 2.2 Create Database if not exists
            $pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            $pdo->exec("USE `$name`");

            // 2.3 Import Schema
            if (!file_exists($schemaFile)) {
                jsonResponse('error', 'Schema file (schema.sql) not found.');
            }
            $sql = file_get_contents($schemaFile);
            $pdo->exec($sql);

            // 2.4 Write Config File
            if (!file_exists($sampleConfigFile)) {
                jsonResponse('error', 'Sample config file (config.sample.php) not found.');
            }
            $configContent = file_get_contents($sampleConfigFile);
            $configContent = str_replace("define('DB_HOST', 'localhost');", "define('DB_HOST', '$host');", $configContent);
            $configContent = str_replace("define('DB_NAME', 'send');", "define('DB_NAME', '$name');", $configContent);
            $configContent = str_replace("define('DB_USER', 'root');", "define('DB_USER', '$user');", $configContent);
            $configContent = str_replace("define('DB_PASS', '');", "define('DB_PASS', '$pass');", $configContent);

            if (file_put_contents($configFile, $configContent) === false) {
                jsonResponse('error', 'Failed to write config.php. Check permissions.');
            }

            jsonResponse('success');

        } catch (PDOException $e) {
            jsonResponse('error', 'Database Error: ' . $e->getMessage());
        } catch (Exception $e) {
            jsonResponse('error', 'Error: ' . $e->getMessage());
        }
    }
    exit;
}

// 3. Render Installation Wizard
$phpVersion = phpversion();
$pdoInstalled = extension_loaded('pdo_mysql');
$writable = is_writable(__DIR__);
$canInstall = version_compare($phpVersion, '7.4', '>=') && $pdoInstalled && $writable;

?>
<!DOCTYPE html>
<html lang="zh-CN">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>安装 Send - Wildhens</title>
    <link rel="stylesheet" href="install/assets/css/installer.css">
    <link rel="icon" href="favicon.ico">
</head>

<body>
    <div class="installer-container">
        <div class="installer-header">
            <img src="logo.png" alt="Logo" class="installer-logo" onerror="this.style.display='none'">
            <h1 class="installer-title">Send 安装向导</h1>
            <p class="installer-subtitle">只需几步，即可开启极速文件传输之旅</p>
        </div>

        <div class="step-indicator">
            <div class="step active"></div>
            <div class="step"></div>
            <div class="step"></div>
        </div>

        <div class="installer-body">
            <!-- Step 1: Check -->
            <div id="step-1" class="step-content active">
                <h2>🔍 环境检查</h2>

                <div class="status-check-item">
                    <span>PHP 版本 (>= 7.4)</span>
                    <span
                        class="status-badge <?php echo version_compare($phpVersion, '7.4', '>=') ? 'ok' : 'error'; ?>">
                        <?php echo $phpVersion; ?>
                    </span>
                </div>
                <div class="status-check-item">
                    <span>PDO MySQL 扩展</span>
                    <span class="status-badge <?php echo $pdoInstalled ? 'ok' : 'error'; ?>">
                        <?php echo $pdoInstalled ? '已安装' : '未安装'; ?>
                    </span>
                </div>
                <div class="status-check-item">
                    <span>根目录写入权限</span>
                    <span class="status-badge <?php echo $writable ? 'ok' : 'error'; ?>">
                        <?php echo $writable ? '可写' : '不可写'; ?>
                    </span>
                </div>

                <div style="margin-top: 30px;">
                    <?php if ($canInstall): ?>
                        <button onclick="nextStep1()" class="btn-primary">下一步</button>
                    <?php else: ?>
                        <div class="error-message" style="display:block">请修复以上问题后刷新页面。</div>
                        <button class="btn-primary" disabled>无法继续</button>
                    <?php endif; ?>
                </div>
            </div>

            <!-- Step 2: Config -->
            <div id="step-2" class="step-content">
                <h2>🗄️ 数据库配置</h2>
                <div class="error-message"></div>
                <form id="db-form">
                    <div class="form-group">
                        <label>数据库地址 (Host)</label>
                        <input type="text" name="db_host" value="localhost" required>
                    </div>
                    <div class="form-group">
                        <label>数据库名 (Database)</label>
                        <input type="text" name="db_name" value="send" required>
                    </div>
                    <div class="form-group">
                        <label>用户名 (User)</label>
                        <input type="text" name="db_user" value="root" required>
                    </div>
                    <div class="form-group">
                        <label>密码 (Password)</label>
                        <input type="password" name="db_pass" placeholder="数据库密码">
                    </div>
                    <button type="submit" class="btn-primary">安装并初始化</button>
                </form>
            </div>

            <!-- Step 3: Success -->
            <div id="step-3" class="step-content" style="text-align: center;">
                <h2 style="justify-content: center; color: var(--success-color);">🎉 安装成功!</h2>
                <div style="font-size: 3rem; margin: 20px;">🚀</div>
                <p>Send 已成功配置完毕。</p>
                <p style="color: var(--text-muted); font-size: 0.9rem;">为了安全起见，建议您在安装完成后删除 <code>install.php</code> 文件。
                </p>

                <div style="margin-top: 30px;">
                    <a href="index.php" class="btn-primary"
                        style="display: inline-block; text-decoration: none;">开始使用</a>
                </div>
            </div>
        </div>
    </div>

    <script src="install/assets/js/installer.js"></script>
</body>

</html>