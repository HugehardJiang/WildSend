-- Database Schema for Send
-- Database: send

CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(50) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) DEFAULT NULL, -- Nullable for SSO users
    `sso_subject` VARCHAR(255) DEFAULT NULL UNIQUE, -- Wildhens User ID
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS `rooms` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `room_code` VARCHAR(10) NOT NULL UNIQUE,
    `owner_id` INT DEFAULT NULL, -- NULL for guest rooms
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `signals` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `room_id` INT NOT NULL,
    `sender_id` VARCHAR(50) NOT NULL, -- specific peer ID (e.g. 'host', 'peer', or 'user_123')
    `receiver_id` VARCHAR(50) NOT NULL,
    `type` VARCHAR(20) NOT NULL, -- 'offer', 'answer', 'candidate', 'join'
    `data` TEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE
);

CREATE INDEX idx_room_code ON `rooms`(`room_code`);
CREATE INDEX idx_signal_receiver ON `signals`(`room_id`, `receiver_id`);
