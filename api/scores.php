<?php
require "db.php";
header("Content-Type: application/json");

// READ path: daily scores for the 7 days ending on one date
// Get the end date from the URL (?end=YYYY-MM-DD). If it is missing, use today.
$end = $_GET["end"] ?? date("Y-m-d");

// Check the date looks like YYYY-MM-DD and is a real day on the calendar
$dateIsValid = false;
if (is_string($end) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $end)) {
    $parts = explode("-", $end);
    $dateIsValid = checkdate((int)$parts[1], (int)$parts[2], (int)$parts[0]);
}
if (!$dateIsValid) {
    http_response_code(400);
    echo json_encode(["error" => "end must be a real date in YYYY-MM-DD format"]);
    exit;
}

// Prepare the three questions we will ask the database for each day.
// Each ? is filled in with the day's date when we run it.

// 1. Does this day have any habit_logs rows for active habits?
//    (Logs of archived habits do not count, so they cannot turn "no data" into a 0.)
$countStmt = $pdo->prepare(
    "SELECT COUNT(*)
     FROM habit_logs
     JOIN habits ON habits.id = habit_logs.habit_id
     WHERE habit_logs.log_date = ?
       AND habits.is_active = 1"
);

// 2. Numerator: points earned that day (weight_at_log of completed rows, active habits only)
$earnedStmt = $pdo->prepare(
    "SELECT SUM(habit_logs.weight_at_log)
     FROM habit_logs
     JOIN habits ON habits.id = habit_logs.habit_id
     WHERE habit_logs.log_date = ?
       AND habit_logs.completed = 1
       AND habits.is_active = 1"
);

// 3. Denominator: points possible that day (weight of every active habit created by then)
$possibleStmt = $pdo->prepare(
    "SELECT SUM(weight)
     FROM habits
     WHERE is_active = 1
       AND DATE(created_at) <= ?"
);

// Start 6 days before the end date
$day = new DateTime($end);
$day->modify("-6 days");

// Work out the score for each of the 7 days, oldest first
$days = [];
for ($i = 0; $i < 7; $i++) {
    $date = $day->format("Y-m-d");

    // Count the logs for active habits on this day
    $countStmt->execute([$date]);
    $logCount = (int)$countStmt->fetchColumn();

    // Add up the points earned (SUM gives NULL when no rows match, and (int) turns that into 0)
    $earnedStmt->execute([$date]);
    $earned = (int)$earnedStmt->fetchColumn();

    // Add up the points possible
    $possibleStmt->execute([$date]);
    $possible = (int)$possibleStmt->fetchColumn();

    // No logs for active habits, or no habits to score: there is no score for this day
    if ($logCount === 0 || $possible === 0) {
        $score = null;
    } else {
        $score = (int)round((100 * $earned) / $possible);
    }

    // Save this day's result in the list
    $days[] = ["date" => $date, "score" => $score];

    // Move on to the next day
    $day->modify("+1 day");
}

// Send back the 7 days
echo json_encode([
    "range" => "week",
    "days" => $days
]);
