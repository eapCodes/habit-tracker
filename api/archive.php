<?php
require "db.php";
header("Content-Type: application/json");

// Only allow POST: archiving changes data, so a plain page visit (GET) must not do it
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["error" => "Only POST is allowed"]);
    exit;
}

// Get the input from the JSON body
$data = json_decode(file_get_contents("php://input"), true);
$id = $data["id"] ?? 0;

// Check id is a whole number above 0
if (!is_int($id) || $id < 1) {
    http_response_code(400);
    echo json_encode(["error" => "id must be a whole number above 0"]);
    exit;
}

// Look up the habit: it must exist and still be active
$stmt = $pdo->prepare("SELECT id FROM habits WHERE id = ? AND is_active = 1");
$stmt->execute([$id]);
$habit = $stmt->fetch(PDO::FETCH_ASSOC);
if ($habit === false) {
    http_response_code(400);
    echo json_encode(["error" => "No active habit with that id"]);
    exit;
}

// Archive the habit: hide it by setting is_active to 0.
// We do NOT delete the row, so the habit and its habit_logs history stay in the database.
$stmt = $pdo->prepare("UPDATE habits SET is_active = 0 WHERE id = ?");
$stmt->execute([$id]);

// Send back what was done
echo json_encode([
    "id" => $id,
    "archived" => true
]);
