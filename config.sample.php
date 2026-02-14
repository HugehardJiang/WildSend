<?php
// WebRTC & Database Configuration

// Database Credentials
define('DB_HOST', 'localhost');
define('DB_NAME', 'send');
define('DB_USER', 'root');
define('DB_PASS', '');

try {
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    // In production, log this instead of showing
    die("Database connection failed: " . $e->getMessage());
}

// WebRTC ICE Servers
$iceServers = [
    [
        'urls' => 'stun:stun.l.google.com:19302'
    ]
    // Add TURN servers here if needed
];

// Return JSON if requested directly
if (basename($_SERVER['PHP_SELF']) == 'config.php') {
    header('Content-Type: application/json');
    echo json_encode(['iceServers' => $iceServers]);
}

// SSO Configuration (Wildhens Passport) - Optional
define('SSO_CLIENT_ID', ''); 
define('SSO_CLIENT_SECRET', ''); 
define('SSO_REDIRECT_URI', 'http://localhost/send/sso_login.php');
define('SSO_AUTH_SERVER', 'https://www.wildhens.com');
?>
