<?php
require "db.php";
header("Content-Type: application/json");

// WRITE path: save one check-in
if ($_SERVER["REQUEST_METHOD"] === "POST") {
    // Get the input from the JSON body
    $data = json_decode(file_get_contents("php://input"), true);
    $habitId = $data["habit_id"] ?? 0;
    $date = $data["date"] ?? "";
    $completed = $data["completed"] ?? -1;

    // Check habit_id is a whole number above 0
    if (!is_int($habitId) || $habitId < 1) {
        http_response_code(400);
        echo json_encode(["error" => "habit_id must be a whole number above 0"]);
        exit;
    }

    // Check the date looks like YYYY-MM-DD and is a real day on the calendar
    $dateIsValid = false;
    if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        $parts = explode("-", $date);
        $dateIsValid = checkdate((int)$parts[1], (int)$parts[2], (int)$parts[0]);
    }
    if (!$dateIsValid) {
        http_response_code(400);
        echo json_encode(["error" => "date must be a real date in YYYY-MM-DD format"]);
        exit;
    }

    // Check completed is exactly 0 or 1
    if ($completed !== 0 && $completed !== 1) {
        http_response_code(400);
        echo json_encode(["error" => "completed must be 0 or 1"]);
        exit;
    }

    // Look up the habit: it must exist and be active, and we need its weight
    $stmt = $pdo->prepare("SELECT weight FROM habits WHERE id = ? AND is_active = 1");
    $stmt->execute([$habitId]);
    $habit = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($habit === false) {
        http_response_code(400);
        echo json_encode(["error" => "No active habit with that habit_id"]);
        exit;
    }
    $weight = (int)$habit["weight"];

    // Save the check-in: add a new row, or update the row if this habit
    // already has one for this date (the UNIQUE key on habit_id + log_date)
    $stmt = $pdo->prepare(
        "INSERT INTO habit_logs (habit_id, log_date, completed, weight_at_log)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE completed = VALUES(completed), weight_at_log = VALUES(weight_at_log)"
    );
    $stmt->execute([$habitId, $date, $completed, $weight]);

    // Send back what was saved
    echo json_encode([
        "habit_id" => $habitId,
        "date" => $date,
        "completed" => $completed,
        "weight_at_log" => $weight
    ]);
    exit;
}

// READ path: list the habit_ids completed on one date
// Get the date from the URL (?date=YYYY-MM-DD)
$date = $_GET["date"] ?? "";

// Check the date looks like YYYY-MM-DD and is a real day on the calendar
$dateIsValid = false;
if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
    $parts = explode("-", $date);
    $dateIsValid = checkdate((int)$parts[1], (int)$parts[2], (int)$parts[0]);
}
if (!$dateIsValid) {
    http_response_code(400);
    echo json_encode(["error" => "date must be a real date in YYYY-MM-DD format"]);
    exit;
}

// Find every habit that was marked done on that date
$stmt = $pdo->prepare("SELECT habit_id FROM habit_logs WHERE log_date = ? AND completed = 1 ORDER BY habit_id");
$stmt->execute([$date]);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Turn the rows into a plain list of numbers, like [1, 3]
$habitIds = [];
foreach ($rows as $row) {
    $habitIds[] = (int)$row["habit_id"];
}

// Send the list back
echo json_encode($habitIds);
