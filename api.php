<?php
// API Handler - MySQL Version
// Prevent HTML error output to ensure JSON validity
ini_set('display_errors', 0);
error_reporting(E_ALL);

session_start();
require_once 'config.php';

header('Content-Type: application/json');

try {
    $input = json_decode(file_get_contents('php://input'), true);
    // If input is null, it might be a GET request or empty body, ensure we don't crash
    if (is_null($input))
        $input = [];

    $action = $input['action'] ?? '';
    $userId = $_SESSION['user_id'] ?? null; // Null if guest

    // Cleanup old signals/rooms periodically (1% chance)
    if (rand(1, 100) == 1) {
        try {
            // Delete signals older than 1 hour
            $pdo->exec("DELETE FROM signals WHERE created_at < NOW() - INTERVAL 1 HOUR");
            // Delete guest rooms older than 24 hours (fallback)
            $pdo->exec("DELETE FROM rooms WHERE owner_id IS NULL AND created_at < NOW() - INTERVAL 24 HOUR");
            // Delete inactive user rooms (no heartbeat for 1 hour)
            $pdo->exec("DELETE FROM rooms WHERE updated_at < NOW() - INTERVAL 1 HOUR");
        } catch (Exception $e) {
            // Ignore cleanup errors (e.g. missing column) so main request succeeds
        }
    }

    switch ($action) {
        case 'create_room':
            $roomCode = generateRoomId();
            // Insert into DB
            $stmt = $pdo->prepare("INSERT INTO rooms (room_code, owner_id) VALUES (?, ?)");
            if ($stmt->execute([$roomCode, $userId])) {
                echo json_encode(['status' => 'success', 'room_id' => $roomCode]);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Failed to create room']);
            }
            break;

        case 'heartbeat':
            $roomCode = $input['room_id'] ?? '';
            if ($roomCode) {
                try {
                    $stmt = $pdo->prepare("UPDATE rooms SET updated_at = NOW() WHERE room_code = ?");
                    $stmt->execute([$roomCode]);
                } catch (Exception $e) {
                    // Ignore if updated_at column missing
                }
            }
            echo json_encode(['status' => 'success']);
            break;

        case 'join_room':
            $roomCode = $input['room_id'] ?? '';
            if (!$roomCode) {
                echo json_encode(['status' => 'error', 'message' => 'Invalid room ID']);
                break;
            }

            try {
                // Check if room exists and is active (heartbeat within last 30 mins for safety)
                $stmt = $pdo->prepare("SELECT id FROM rooms WHERE room_code = ? AND updated_at > NOW() - INTERVAL 30 MINUTE");
                $stmt->execute([$roomCode]);
            } catch (Exception $e) {
                // Fallback if updated_at is missing
                $stmt = $pdo->prepare("SELECT id FROM rooms WHERE room_code = ?");
                $stmt->execute([$roomCode]);
            }

            if ($stmt->fetch()) {
                echo json_encode(['status' => 'success']);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Room not found or inactive']);
            }
            break;

        case 'send_signal':
            // Expects: room_id (code), to, from, signal
            $roomCode = $input['room_id'] ?? '';
            $to = $input['to'] ?? '';
            $from = $input['from'] ?? ''; // Sender ID (e.g., 'host', 'peer')
            $signalData = $input['signal'] ?? '';

            // Get Room ID
            $stmt = $pdo->prepare("SELECT id FROM rooms WHERE room_code = ?");
            $stmt->execute([$roomCode]);
            $room = $stmt->fetch();

            if (!$room) {
                echo json_encode(['status' => 'error', 'message' => 'Room not found']);
                exit;
            }

            $stmt = $pdo->prepare("INSERT INTO signals (room_id, sender_id, receiver_id, type, data) VALUES (?, ?, ?, ?, ?)");
            // Determine type from JSON if possible, else 'unknown'
            $type = 'unknown';
            $decoded = json_decode($signalData, true);
            if (isset($decoded['type']))
                $type = $decoded['type'];
            elseif (isset($decoded['candidate']))
                $type = 'candidate';

            $stmt->execute([$room['id'], $from, $to, $type, $signalData]);
            echo json_encode(['status' => 'success']);
            break;

        case 'get_signals':
            $roomCode = $input['room_id'] ?? '';
            $myId = $input['my_id'] ?? ''; // 'host' or 'peer' (the receiver)

            // Update room heartbeat if host checks signals
            if ($myId === 'host') {
                try {
                    $upd = $pdo->prepare("UPDATE rooms SET updated_at = NOW() WHERE room_code = ?");
                    $upd->execute([$roomCode]);
                } catch (Exception $e) {
                }
            }

            $stmt = $pdo->prepare("
                SELECT s.id, s.data as signal_data 
                FROM signals s
                JOIN rooms r ON s.room_id = r.id
                WHERE r.room_code = ? AND s.receiver_id = ?
                ORDER BY s.id ASC
            ");
            $stmt->execute([$roomCode, $myId]);
            $signals = $stmt->fetchAll();

            // Prepare response
            $messages = [];
            $idsToDelete = [];
            foreach ($signals as $sig) {
                $messages[] = ['signal' => $sig['signal_data']];
                $idsToDelete[] = $sig['id'];
            }

            // Delete fetched signals to avoid re-reading
            if (!empty($idsToDelete)) {
                $placeholders = implode(',', array_fill(0, count($idsToDelete), '?'));
                $delStmt = $pdo->prepare("DELETE FROM signals WHERE id IN ($placeholders)");
                $delStmt->execute($idsToDelete);
            }

            echo json_encode(['messages' => $messages]);
            break;

        case 'get_my_rooms':
            if (!$userId) {
                echo json_encode(['status' => 'error', 'message' => 'Not logged in']);
                exit;
            }

            try {
                // Active rooms (heartbeat within 1 min)
                $stmt = $pdo->prepare("SELECT room_code, created_at FROM rooms WHERE owner_id = ? AND updated_at > NOW() - INTERVAL 1 MINUTE ORDER BY created_at DESC");
                $stmt->execute([$userId]);
            } catch (Exception $e) {
                // Fallback: If error (e.g. missing column), return empty list instead of garbage
                $rooms = [];
            }

            $rooms = $stmt->fetchAll();
            echo json_encode(['status' => 'success', 'rooms' => $rooms]);
            break;

        default:
            echo json_encode(['status' => 'error', 'message' => 'Invalid action']);
            break;
    }

} catch (Exception $e) {
    // Catch any DB connection errors or otherwise
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}

function generateRoomId($length = 6)
{
    $characters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    $max = strlen($characters) - 1;
    $randomString = '';
    for ($i = 0; $i < $length; $i++) {
        $randomString .= $characters[rand(0, $max)];
    }
    return $randomString;
}
?>