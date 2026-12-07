# Habit Tracker: Requirements

CS 3311 Web Application Development · Eduardo A. Paz · December 2026

## 1. Purpose

The Habit Tracker helps a person build daily habits. Each habit has a weight from 1 to 5 for how much it matters. Each day the user ticks off the habits they did, and the app turns that into one score from 0 to 100:

```
score = 100 x sum(weight x done) / sum(weight)
```

Missing a heavy habit lowers the score more than missing a light one. The app saves every check-in in a database and shows the score for today and for the last 7 days.

## 2. Intended users

- One person tracking their own habits on their own computer, in a web browser.
- There are no accounts yet: everyone who opens the page sees and changes the same list.
- Users are not expected to know anything technical. The page explains how scoring works.

## 3. Functional requirements

| ID | Requirement | Implemented in |
|---|---|---|
| FR-1 | When the page opens, the app shows every active habit with its name and weight. | `api/habits.php` (GET); `script.js`: `loadHabits()`, `renderHabits()` |
| FR-2 | The user can add a habit with a name (1-60 characters) and a whole-number weight from 1 to 5. The browser rejects names with characters other than letters, numbers and basic punctuation, and names already on the list. The server rejects an empty or too-long name and a weight outside 1-5. | `index.html` (`#add-form`); `script.js`: form `submit` handler; `api/habits.php` (POST) |
| FR-3 | The user can tick or untick a habit for today. Each change is saved to the database for today's local date. | `script.js`: checkbox `change` handler, `todayString()`; `api/checkins.php` (POST) |
| FR-4 | When the page opens, habits already ticked today are shown as ticked. | `script.js`: `loadHabits()`; `api/checkins.php` (GET) |
| FR-5 | If a check-in cannot be saved, the tick is undone and an error message is shown. | `script.js`: checkbox `change` handler |
| FR-6 | The user can delete a habit with the "×" button after confirming. The habit is archived (hidden), not erased: its row and history stay in the database. If the archive fails, the habit stays on the list and an error message is shown. | `script.js`: delete button `click` handler; `api/archive.php` (POST) |
| FR-7 | The app shows today's score (0-100) and a progress bar, updated immediately when a box is ticked or unticked. | `script.js`: `calcScore()`, `renderScore()`; `index.html` (`#score-card`) |
| FR-8 | The page explains how the score is calculated. | `index.html` (`#how-scoring`) |
| FR-9 | The Day tab of the chart shows one bar per habit with the points earned today out of its weight. | `script.js`: `renderChart()`, `makeBar()` |
| FR-10 | The Week tab shows one bar per day for the 7 days ending today, labeled with the weekday. A day with no check-ins is shown as empty ("–"), not as 0. The note shows the average of the days that have data. | `api/scores.php`; `script.js`: `loadWeek()`, `weekdayName()`, `renderWeekChart()`; `style.css` (`.is-empty`) |
| FR-11 | The Week data is reloaded when the Week tab is chosen, after a check-in is saved, and after a habit is archived. If it cannot be loaded, the chart note shows an error and the other tabs still work. | `script.js`: `loadWeek()` and its callers |
| FR-12 | Daily scores for past days use only habits that are still active and that existed on that day. | `api/scores.php` |

## 4. Non-functional requirements

| ID | Requirement | How it is met |
|---|---|---|
| NFR-1 | Works in a current version of Chrome, Firefox or Edge. | Uses only standard HTML, CSS and JavaScript (`fetch`, `async`/`await`). |
| NFR-2 | Data is stored in MySQL and is kept after a refresh or browser restart. | Tables `habits` and `habit_logs` (`schema.sql`), accessed through PDO (`api/db.php`). |
| NFR-3 | All input is checked on the server, not only in the browser. Bad input gets HTTP 400 and `{"error": "..."}`. | Checks in every file in `api/`. Note: the name's character rule and the duplicate-name check run only in the browser. |
| NFR-4 | Protection against SQL injection. | Every query that uses user input is a prepared statement with `?` placeholders. |
| NFR-5 | Dates are the user's local date, not UTC. | `todayString()` and `weekdayName()` in `script.js` build dates from local year, month and day. |
| NFR-6 | Basic accessibility. | Every checkbox has a `<label>`; the "×" button has an `aria-label` such as "Delete Reading"; buttons show a visible outline on keyboard focus. |
| NFR-7 | History is never lost by deleting a habit. | Archive with `is_active = 0`; foreign key from `habit_logs` to `habits`. |

## 5. Constraints

- Runs locally on **XAMPP**: Apache, PHP 8, MySQL/MariaDB. It must be opened at `http://localhost/habit-tracker/`, not as a file or through Live Server.
- **No frameworks or libraries**: plain HTML, CSS and JavaScript on the front end, and plain PHP with PDO on the back end.
- The database uses the XAMPP default login (`root`, no password), which is only safe on a local computer.
- A single user and a single list of habits.

## 6. Out of scope / future work

- **Month and Year tabs:** they show fixed sample numbers from `script.js`, labeled "(sample data)". Real monthly and yearly averages are future work.
- **Login and user accounts:** registering, logging in, password hashing and sessions, so each person has their own habits.
- Editing a habit's name or weight.
- Checking in for a past day (only today can be ticked).
- Restoring an archived habit from the page (for now, only by setting `is_active` back to 1 in phpMyAdmin).
- A layout tuned for phones and small screens.
