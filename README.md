# Habit Tracker

A web app for tracking daily habits. Each habit has a **weight from 1 to 5** for how much it matters. You tick off habits each day and get a **daily score from 0 to 100**. A chart shows today's habits and your scores for the last 7 days.

**CS 3311 Web Application Development, Idaho State University**
**Author:** Eduardo A. Paz

## Scoring

```
score = 100 x sum(weight x done) / sum(weight)
```

Each habit is either done (1) or not done (0). A done habit earns its weight in points. The score is the points earned out of the points possible, rounded to a whole number. All habits done = 100. Skipping a heavy habit costs more than skipping a light one.

Example: Reading (weight 3, done), Exercise (2, done), Meditation (2, not done) gives 100 x 5 / 7 = 71.

**Week view:** each day gets its own score with the same formula. A day with no check-ins at all has **no score** (shown as "–"), not 0. The week average uses only the days that have a score.

## Features

- **Add a habit** with a name and a weight from 1 to 5. The browser checks the name (allowed characters, no duplicate of a habit on the list) and the weight. The server checks again before saving.
- **Daily check-ins:** tick or untick a habit for today. Each tick is saved to the database, so it is still there after a refresh. If the save fails, the tick is undone and an error message appears.
- **Delete a habit:** the "×" button asks you to confirm, then archives the habit. It disappears from the page, but its row and history stay in the database (see [Database](#database)).
- **Daily score** with a progress bar, updated as soon as you tick a box, and a "How scoring works" box on the page.
- **Chart, Day tab (real data):** one bar per habit, showing the points it earned today.
- **Chart, Week tab (real data):** one bar per day for the last 7 days (ending today), with the average of the days that have data.

**Still sample data:** the **Month** and **Year** tabs show fixed example numbers written in `script.js`, not your data. The chart note on those tabs says "(sample data)".

## Future work

- Real data for the **Month** and **Year** tabs (they are sample data now)
- **Login and user accounts** (register / login, `password_hash()`, PHP sessions). Right now there is one shared list of habits with no login.
- Also not done yet: editing a habit, checking in on a past day, restoring an archived habit from the page, and a layout tuned for phones.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | HTML, CSS, vanilla JavaScript (no frameworks or libraries) |
| Back end | PHP 8 with PDO |
| Database | MySQL / MariaDB (XAMPP, phpMyAdmin) |
| Version control | Git and GitHub |

## Project structure

```
habit-tracker/
  index.html          page layout: habit list, add form, score card, chart
  style.css           styling and layout
  script.js           score, drawing the page, form checks, chart, fetch calls to the API
  schema.sql          creates the database and tables, adds 3 starter habits
  README.md           this file
  api/
    db.php            connects to MySQL with PDO (used by every other api file)
    habits.php        list active habits, add a habit
    checkins.php      save one check-in, list the habits done on a date
    archive.php       archive (hide) a habit
    scores.php        daily scores for 7 days
  docs/
    requirements.md   requirements document
    er-diagram.png    ER diagram (added separately)
```

## API

All endpoints send and return JSON. Errors come back as `{"error": "..."}`.

| File | Method | Input | Output | Errors |
|---|---|---|---|---|
| `api/habits.php` | GET | none | Active habits, by id: `[{"id":1,"name":"Reading","weight":3}, ...]` | none |
| `api/habits.php` | POST | `{"name": "Reading", "weight": 3}` | The new habit: `{"id":6,"name":"Reading","weight":3}` | 400 if the name is empty or longer than 60 characters, or the weight is not 1-5 |
| `api/checkins.php` | GET | `?date=YYYY-MM-DD` | Ids of habits completed that day: `[1, 3]` | 400 if the date is not a real `YYYY-MM-DD` date |
| `api/checkins.php` | POST | `{"habit_id": 1, "date": "2026-12-07", "completed": 1}` (completed is 0 or 1) | What was saved: `{"habit_id":1,"date":"2026-12-07","completed":1,"weight_at_log":3}` | 400 if `habit_id` is not a whole number above 0, the date is not real, `completed` is not 0 or 1, or there is no active habit with that id |
| `api/archive.php` | POST | `{"id": 4}` | `{"id":4,"archived":true}` | 400 if `id` is not a whole number above 0 or is not an active habit; 405 for any method other than POST |
| `api/scores.php` | GET | `?end=YYYY-MM-DD` (optional; if missing, the server's date is used) | 7 days, oldest first: `{"range":"week","days":[{"date":"2026-12-01","score":75}, ...]}`. `score` is `null` on a day with no data | 400 if `end` is not a real `YYYY-MM-DD` date |

Notes:
- In `habits.php` and `checkins.php`, any method other than POST is handled like GET.
- The page always sends the browser's **local** date, because the server's clock may be in a different time zone.
- Every query that uses input from the user is a **prepared statement**.

## Database

ER diagram: see `docs/er-diagram.png`

**habits**: one row per habit.

| Column | Type | Meaning |
|---|---|---|
| `id` | INT, primary key, auto increment | habit number |
| `name` | VARCHAR(60), required | habit name |
| `weight` | TINYINT, required, CHECK 1-5 | how much the habit counts |
| `is_active` | TINYINT(1), default 1 | 1 = shown, 0 = archived (hidden) |
| `created_at` | TIMESTAMP, default now | when the habit was added |

**habit_logs**: one row per habit per day, created the first time that habit is ticked or unticked that day.

| Column | Type | Meaning |
|---|---|---|
| `id` | INT, primary key, auto increment | row number |
| `habit_id` | INT, required, **foreign key** to `habits.id` | which habit |
| `log_date` | DATE, required | which day |
| `completed` | TINYINT(1), default 0 | 1 = done, 0 = not done |
| `weight_at_log` | TINYINT, required | the habit's weight on that day |

- **UNIQUE (`habit_id`, `log_date`):** a habit can have only one row per day. Ticking again on the same day updates that row instead of adding a new one.
- **Foreign key** `habit_logs.habit_id` → `habits.id`: every log must belong to a habit that exists.

**Why habits are archived instead of deleted:** deleting a habit would lose its history, and the week scores for past days would change. The foreign key also stops a habit that has logs from being deleted. So "Delete" sets `is_active = 0`: the habit is hidden from the page, but its row and its logs stay. An archived habit no longer counts in any score.

**Why `weight_at_log` is stored:** it records what the habit was worth on that day, so that if a habit's weight is changed in the future, past days keep the points they really earned. (The app has no "edit weight" feature yet, so for now it always equals the habit's weight.)

## How to run it (XAMPP)

1. Install [XAMPP](https://www.apachefriends.org/) and open the **XAMPP Control Panel**.
2. Click **Start** next to **Apache** and next to **MySQL**.
3. Copy the `habit-tracker` folder into `C:\xampp\htdocs\`, so you have `C:\xampp\htdocs\habit-tracker\index.html`.
4. Open http://localhost/phpmyadmin, click the **SQL** tab, paste everything from `schema.sql`, and click **Go**. This creates the `habit_tracker` database, both tables, and 3 starter habits. Run it **only once**: a second time it stops with a "table already exists" error.
5. Open http://localhost/habit-tracker/ in your browser.

**It will not work** if you open `index.html` directly (double-click) or use VS Code's Live Server. The page gets its data from the PHP files in `api/`, and PHP only runs when the page is served by Apache at `http://localhost/...`.

The connection in `api/db.php` uses the XAMPP defaults (user `root`, empty password). That is for local development only.
