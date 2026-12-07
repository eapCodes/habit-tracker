let habits = [];

function calcScore(list) {
    let earned = 0;
    let total = 0;

    for (const h of list) {
        total += h.weight;
        if (h.done) {
            earned += h.weight;
        }
    }

    if (total === 0) {
        return 0;
    }
    return Math.round((100 * earned) / total);
}

const habitList = document.getElementById("habit-list");
const scoreValue = document.getElementById("score-value");
const scoreMeter = document.getElementById("score-meter");

function renderHabits() {
    habitList.innerHTML = "";

    for (const h of habits) {
        const li = document.createElement("li");

        const box = document.createElement("input");
        box.type = "checkbox";
        box.id = "habit-" + h.id;
        box.checked = h.done;
        box.addEventListener("change", async function () {
            // Remember the old value so we can undo it if the save fails
            const oldDone = h.done;
            h.done = box.checked;
            render();

            // Turn true/false into 1/0, because the server wants a number
            let completed = 0;
            if (h.done) {
                completed = 1;
            }

            // WRITE path: save this check-in in MySQL
            try {
                const res = await fetch("api/checkins.php", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ habit_id: h.id, date: todayString(), completed: completed }),
                });
                if (!res.ok) {
                    throw new Error("Server rejected the check-in");
                }

                // Saved: reload the week data so the Week chart is up to date
                loadWeek();
            } catch (err) {
                // The save failed: put the old value back and redraw the page
                h.done = oldDone;
                render();

                // render() made a new checkbox, so find it and show the error on it
                const newBox = document.getElementById("habit-" + h.id);
                newBox.setCustomValidity("Could not save the check-in. Is Apache running?");
                newBox.reportValidity();
            }
        });

        const label = document.createElement("label");
        label.htmlFor = box.id;
        label.textContent = h.name;

        const badge = document.createElement("span");
        badge.textContent = "weight ×" + h.weight;

        // Delete button: "×" on screen, and a full name for screen readers
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "delete-btn";
        deleteBtn.textContent = "×";
        deleteBtn.setAttribute("aria-label", "Delete " + h.name);
        deleteBtn.addEventListener("click", async function () {
            // Ask first. If the user clicks Cancel, stop here and change nothing.
            const sure = confirm('Delete "' + h.name + '"? Its history is kept.');
            if (!sure) {
                return;
            }

            // WRITE path: archive the habit in MySQL (sets is_active = 0)
            try {
                const res = await fetch("api/archive.php", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: h.id }),
                });
                if (!res.ok) {
                    throw new Error("Server rejected the archive");
                }
            } catch (err) {
                // The archive failed: keep the habit and show the error on its checkbox
                box.setCustomValidity("Could not delete the habit. Is Apache running?");
                box.reportValidity();
                return;
            }

            // The archive worked: keep every habit except this one, then redraw
            habits = habits.filter(function (item) {
                return item.id !== h.id;
            });
            render();

            // Archived: reload the week data, because this habit no longer counts
            loadWeek();
        });

        li.append(box, label, badge, deleteBtn);
        habitList.appendChild(li);
    }
}

function renderScore() {
    const score = calcScore(habits);
    scoreValue.textContent = score;
    scoreMeter.value = score;
}

function render() {
    renderHabits();
    renderScore();
    renderChart();
}

// ---------- Server (PHP + MySQL) ----------

// Today's date as "YYYY-MM-DD", using the user's LOCAL date (not UTC)
function todayString() {
    const now = new Date();
    const year = now.getFullYear();
    let month = now.getMonth() + 1; // getMonth() counts from 0, so January is 0
    let day = now.getDate();

    // Add a leading zero so 4 becomes "04"
    if (month < 10) {
        month = "0" + month;
    }
    if (day < 10) {
        day = "0" + day;
    }

    return year + "-" + month + "-" + day;
}

// READ path: load habits from MySQL
async function loadHabits() {
    try {
        const res = await fetch("api/habits.php");
        const rows = await res.json();
        habits = rows.map(function (r) {
            return { id: Number(r.id), name: r.name, weight: Number(r.weight), done: false };
        });
    } catch (err) {
        console.error("Could not load habits:", err);
    }

    // READ path: load today's check-ins and tick those habits
    try {
        const res = await fetch("api/checkins.php?date=" + todayString());
        if (!res.ok) {
            throw new Error("Server rejected the check-in request");
        }
        // doneIds is a list of habit ids, like [1, 3]
        const doneIds = await res.json();
        for (const h of habits) {
            if (doneIds.includes(h.id)) {
                h.done = true;
            }
        }
    } catch (err) {
        console.error("Could not load check-ins:", err);
    }

    render();
}

// habit form

const form = document.getElementById("add-form");
const nameInput = document.getElementById("habit-name");
const weightInput = document.getElementById("habit-weight");

form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const name = nameInput.value.trim();
    const weight = Number(weightInput.value);

    if (!/^[A-Za-z0-9][A-Za-z0-9 ,.'&!()-]*$/.test(name)) {
        nameInput.setCustomValidity("Use letters, numbers and basic punctuation only.");
        nameInput.reportValidity();
        return;
    }

    const duplicate = habits.some(function (h) {
        return h.name.toLowerCase() === name.toLowerCase();
    });
    if (duplicate) {
        nameInput.setCustomValidity("You already have a habit with that name.");
        nameInput.reportValidity();
        return;
    }

    if (!Number.isInteger(weight) || weight < 1 || weight > 5) {
        weightInput.setCustomValidity("Weight must be a whole number from 1 to 5.");
        weightInput.reportValidity();
        return;
    }

    // WRITE path: save the habit in MySQL
    try {
        const res = await fetch("api/habits.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name, weight: weight }),
        });
        if (!res.ok) {
            throw new Error("Server rejected the habit");
        }
        const saved = await res.json();
        habits.push({ id: saved.id, name: saved.name, weight: saved.weight, done: false });
    } catch (err) {
        nameInput.setCustomValidity("Could not save the habit. Is Apache running?");
        nameInput.reportValidity();
        return;
    }

    form.reset();
    weightInput.value = 3;
    render();
});

nameInput.addEventListener("input", function () {
    nameInput.setCustomValidity("");
});

weightInput.addEventListener("input", function () {
    weightInput.setCustomValidity("");
});

// Chart
const chart = document.getElementById("chart");
const chartNote = document.getElementById("chart-note");
const rangeButtons = document.querySelectorAll("#range-nav button");
let currentRange = "day";

// Real week data from api/scores.php: 7 days like { date: "2026-12-01", score: 75 }
let weekDays = [];
// true if the last try to load the week data failed
let weekError = false;

// Month and Year still use sample data (Week now uses real data)
const sampleData = {
    month: {
        note: "Weekly averages this month (sample data)",
        labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
        values: [72, 65, 78, 70],
    },
    year: {
        note: "Monthly averages this year (sample data)",
        labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        values: [58, 62, 66, 61, 70, 74, 68, 72, 77, 71, 65, 70],
    },
};

function makeBar(labelText, valueText, heightPercent, isDone) {
    const col = document.createElement("div");
    col.className = "bar-col";

    const value = document.createElement("div");
    value.className = "bar-value";
    value.textContent = valueText;

    const track = document.createElement("div");
    track.className = "bar-track";

    const bar = document.createElement("div");
    bar.className = "bar";
    if (isDone) {
        bar.classList.add("is-done");
    }
    bar.style.height = heightPercent + "%";
    track.appendChild(bar);

    const label = document.createElement("div");
    label.className = "bar-label";
    label.textContent = labelText;

    col.append(value, track, label);
    return col;
}

// READ path: load the scores for the last 7 days (ending today) from MySQL
async function loadWeek() {
    try {
        const res = await fetch("api/scores.php?end=" + todayString());
        if (!res.ok) {
            throw new Error("Server rejected the week request");
        }
        const data = await res.json();
        weekDays = data.days;
        weekError = false;
    } catch (err) {
        console.error("Could not load week data:", err);
        weekDays = [];
        weekError = true;
    }

    // If the Week tab is open right now, redraw it with the new data
    if (currentRange === "week") {
        renderChart();
    }
}

// Turn "2026-12-01" into a short weekday name like "Tue", using LOCAL time.
// (new Date("2026-12-01") would be read as UTC and can give the day before.)
function weekdayName(dateString) {
    const parts = dateString.split("-");
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);

    // JavaScript counts months from 0, so December is 11
    const date = new Date(year, month - 1, day);

    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return names[date.getDay()];
}

// Draw the Week tab from weekDays
function renderWeekChart() {
    // The last load failed: say so and draw no bars
    if (weekError) {
        chartNote.textContent = "Could not load week data. Is Apache running?";
        return;
    }

    // Nothing has arrived from the server yet
    if (weekDays.length === 0) {
        chartNote.textContent = "Loading week data...";
        return;
    }

    // Average only the days that have data (skip null days)
    let total = 0;
    let count = 0;
    for (const d of weekDays) {
        if (d.score !== null) {
            total += d.score;
            count++;
        }
    }

    // Write the note above the chart
    if (count === 0) {
        chartNote.textContent = "Last 7 days (real data): no data yet. Month and Year are still sample data.";
    } else {
        const average = Math.round(total / count);
        chartNote.textContent = "Last 7 days (real data): average " + average + " over " + count +
            " day(s) with data. Days with no data are skipped. Month and Year are still sample data.";
    }

    // One bar per day
    for (const d of weekDays) {
        const label = weekdayName(d.date);
        if (d.score === null) {
            // No data: show a dash and an empty dashed outline, not a 0 bar
            const col = makeBar(label, "–", 0, false);
            col.classList.add("is-empty");
            chart.appendChild(col);
        } else {
            chart.appendChild(makeBar(label, d.score, d.score, false));
        }
    }
}

function renderChart() {
    chart.innerHTML = "";

    rangeButtons.forEach(function (b) {
        b.classList.toggle("active", b.dataset.range === currentRange);
    });

    if (currentRange === "day") {
        chartNote.textContent = "Points earned by habit today (bar height = weight)";
        for (const h of habits) {
            const points = h.done ? h.weight : 0;
            chart.appendChild(makeBar(h.name, points + "/" + h.weight, (h.weight / 5) * 100, h.done));
        }
        return;
    }

    // Week uses the real data from the server
    if (currentRange === "week") {
        renderWeekChart();
        return;
    }

    const data = sampleData[currentRange];
    chartNote.textContent = data.note;
    for (let i = 0; i < data.labels.length; i++) {
        chart.appendChild(makeBar(data.labels[i], data.values[i], data.values[i], false));
    }
}

rangeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
        currentRange = btn.dataset.range;
        renderChart();

        // Week tab chosen: get fresh data from the server (it redraws when it arrives)
        if (currentRange === "week") {
            loadWeek();
        }
    });
});

loadHabits();
loadWeek();
