<!DOCTYPE html>
<html lang="zh-CN">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Send - Wildhens File Transfer</title>
    <link rel="stylesheet" href="assets/css/style.css?v=<?php echo time(); ?>">
    <link rel="icon" href="favicon.ico?v=2">
    <link rel="icon" type="image/png" href="logo.png">
    <link rel="apple-touch-icon" href="logo.png">
</head>

<body>
    <div class="app-container">
        <header>
            <div class="logo">
                <img src="logo.png" alt="Send Logo">
            </div>
            <div class="user-controls">
                <span id="user-status" class="auth-status">访客</span>
                <button id="auth-action-btn" class="btn-action">登录 / 注册</button>
            </div>
        </header>

        <main>
            <!-- Auth Screen -->
            <section id="auth-screen" class="hidden">
                <h2 class="auth-title" id="auth-title">Welcome Back</h2>
                <p class="auth-subtitle">Login to access your devices</p>

                <div class="auth-form">
                    <div class="input-group">
                        <input type="text" id="auth-username" placeholder="Username">
                    </div>
                    <div class="input-group">
                        <input type="password" id="auth-password" placeholder="Password">
                    </div>
                    <button id="auth-submit-btn" class="btn-primary">Login</button>
                    <div class="or-divider">
                        <span id="toggle-auth-mode" class="auth-btn">No account? Register</span>
                    </div>
                    <button id="cancel-auth-btn" class="btn-secondary">Cancel</button>
                </div>
            </section>

            <!-- Init Screen: Create or Join -->
            <section id="init-screen" class="active">

                <div class="init-options">

                    <!-- Left Column: Create / Room Code -->
                    <div class="init-left">
                        <div class="room-box">
                            <h3>您的房间代码</h3>
                            <div id="code-value" class="code-value">...</div>
                            <button id="share-room-btn" class="btn-share">
                                <svg viewBox="0 0 24 24">
                                    <path
                                        d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z" />
                                </svg>
                                分享链接
                            </button>
                        </div>

                        <div id="create-room-btn-container">
                            <button id="create-room-btn" class="btn-primary">
                                <span style="font-size: 1.2rem;">✨</span> 创建新房间
                            </button>
                        </div>
                    </div>

                    <div class="or-divider">或者</div>

                    <!-- Right Column: Join / Active Devices -->
                    <div class="init-right">
                        <!-- Login Recommendation -->
                        <div id="login-tip" class="login-tip">
                            🔒 登录后可自动发现同一账号下的其他设备
                        </div>

                        <!-- My Devices List -->
                        <div id="my-devices-container" class="hidden">
                            <h3
                                style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 15px; text-transform: uppercase; letter-spacing: 1px;">
                                我的活跃设备
                            </h3>
                            <div id="device-list" class="device-list">
                                <!-- Items injected by JS -->
                            </div>
                            <div class="spacer-md"></div>
                        </div>

                        <div class="join-section">
                            <div class="input-group">
                                <input type="text" id="join-code-input" placeholder="输入 6 位数字代码" maxlength="6"
                                    style="text-align: center; letter-spacing: 2px; font-weight: bold;">
                            </div>
                            <div class="spacer-lg"></div>
                            <button id="join-room-btn" class="btn-secondary">加入房间</button>
                        </div>
                    </div>

                </div>
            </section>

            <!-- Transfer Screen -->
            <section id="transfer-screen" class="hidden">
                <div class="transfer-header">
                    <span class="device-badge">房间: <strong id="current-room-id">...</strong></span>
                    <button id="leave-room-btn" class="btn-secondary"
                        style="width: auto; padding: 6px 12px; font-size: 0.8rem;">离开</button>
                </div>

                <div class="drop-area" id="drop-zone">
                    <div class="drop-icon">📂</div>
                    <div class="drop-text">拖拽文件到这里 或 点击上传</div>
                    <input type="file" id="file-input" multiple hidden>
                </div>

                <div class="file-list" id="file-list">
                    <!-- File Items injected by JS -->
                </div>
            </section>
        </main>
    </div>

    <script src="assets/js/app.js?v=<?php echo time(); ?>"></script>
</body>

</html>