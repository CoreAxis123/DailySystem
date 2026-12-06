
const STORAGE_KEY = "DailySystem_v1";
const groups = ["opening", "working", "ending"];

const categories = {
    "시작": "#64748b",
    "유지": "#0d9488",
    "경제": "#2563eb",
    "성장": "#16a34a",
    "관계": "#d97706",
    "휴식": "#0891b2",
    "놀이": "#9333ea",
    "종료": "#64748b"
};

let storageAvailable = true;
let database = {};

try {
    database = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "{}"
    );

    if (!database || typeof database !== "object" ||
        Array.isArray(database)) {
        database = {};
    }
} catch {
    storageAvailable = false;
}

function dateString(date) {
    return date.getFullYear() + "-" +
        String(date.getMonth() + 1).padStart(2, "0") + "-" +
        String(date.getDate()).padStart(2, "0");
}

let currentDate = dateString(new Date());

function shiftedDate(value, amount) {
    const date = new Date(value + "T12:00:00");
    date.setDate(date.getDate() + amount);
    return dateString(date);
}

function activity(name, category, blocks = 1) {
    return {
        name,
        category,
        blocks
    };
}

function defaultDay() {
    return {
        wake: "07:00",
        sleep: "00:00",
        opening: [
            activity("운동", "시작"),
            activity("식사", "시작"),
            activity("샤워", "시작"),
            activity("공부", "성장")
        ],
        working: [
            activity("유지·관리", "유지", 2),
            activity("경제활동", "경제", 16),
            activity("휴식", "휴식", 2),
            activity("자기계발", "성장", 2),
            activity("인간관계", "관계"),
            activity("놀이", "놀이")
        ],
        ending: [
            activity("운동", "종료"),
            activity("샤워", "종료"),
            activity("공부", "성장")
        ]
    };
}

function getDay() {
    if (!database[currentDate]) {
        database[currentDate] = defaultDay();
    }

    return database[currentDate];
}

function save() {
    const status = document.getElementById("saveStatus");

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(database)
        );

        storageAvailable = true;
        status.textContent = "✓ 자동 저장 완료";
        status.style.color = "#16a34a";
    } catch {
        storageAvailable = false;
        status.textContent = "저장 실패 — 백업 필요";
        status.style.color = "#dc2626";
    }
}

function formatTime(minutes) {
    const day = Math.floor(minutes / 1440);
    const hours = Math.floor(minutes / 60) % 24;
    const rest = minutes % 60;

    return (day > 0 ? "+" + day + "일 " : "") +
        String(hours).padStart(2, "0") + ":" +
        String(rest).padStart(2, "0");
}

function toMinutes(value) {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
}

function durationText(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;

    return (h ? h + "시간 " : "") +
        (m ? m + "분" : "");
}

function makeButton(text, action, label = text) {
    const button = document.createElement("button");
    button.textContent = text;
    button.setAttribute("aria-label", label);
    button.onclick = action;
    return button;
}

function move(group, index, direction) {
    const items = getDay()[group];
    const target = index + direction;

    if (target < 0 || target >= items.length) return;

    [items[index], items[target]] =
        [items[target], items[index]];

    render();
    save();
}

function createActivity(item, group, index) {
    const li = document.createElement("li");
    const color = categories[item.category] || "#64748b";

    li.style.borderLeft = "4px solid " + color;

    const header = document.createElement("div");
    header.className = "activity-header";

    const name = document.createElement("input");
    name.className = "activity-name";
    name.value = item.name;
    name.setAttribute("aria-label", "활동 이름");

    name.onchange = () => {
        item.name = name.value.trim() || "새 활동";
        name.value = item.name;
        save();
    };

    const up = makeButton("↑", () => {
        move(group, index, -1);
    }, "위로 이동");

    const down = makeButton("↓", () => {
        move(group, index, 1);
    }, "아래로 이동");

    up.disabled = index === 0;
    down.disabled = index === getDay()[group].length - 1;

    const remove = makeButton("×", () => {
        getDay()[group].splice(index, 1);
        render();
        save();
    }, "활동 삭제");

    remove.className = "delete";

    header.append(name, up, down, remove);

    const meta = document.createElement("div");
    meta.className = "activity-meta";

    const category = document.createElement("select");
    category.setAttribute("aria-label", "활동 분류");

    Object.keys(categories).forEach(key => {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = key;
        category.append(option);
    });

    category.value = item.category;

    category.onchange = () => {
        item.category = category.value;
        render();
        save();
    };

    const schedule = document.createElement("span");
    schedule.className = "schedule";

    meta.append(category, schedule);

    const control = document.createElement("div");
    control.className = "time-control";

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = 1;
    slider.max = 48;
    slider.step = 1;
    slider.value = item.blocks;
    slider.setAttribute("aria-label", "활동 시간");

    const duration = document.createElement("span");
    duration.className = "duration";

    function adjust(value) {
        item.blocks = Math.max(1, Math.min(48, value));
        slider.value = item.blocks;
        updateTimes();
        save();
    }

    slider.oninput = () => adjust(Number(slider.value));

    const minus = makeButton("−", () => {
        adjust(item.blocks - 1);
    }, "30분 감소");

    const plus = makeButton("+", () => {
        adjust(item.blocks + 1);
    }, "30분 증가");

    control.append(minus, slider, plus, duration);

    const blocks = document.createElement("div");
    blocks.className = "blocks";

    li.append(header, meta, control, blocks);

    return li;
}

function updateTimes() {
    const day = getDay();

    let current = toMinutes(day.wake);
    let total = 0;

    groups.forEach(group => {
        const rows = document.getElementById(group).children;

        day[group].forEach((item, index) => {
            const row = rows[index];
            const minutes = item.blocks * 30;

            row.querySelector(".schedule").textContent =
                formatTime(current) + " ~ " +
                formatTime(current + minutes);

            row.querySelector(".duration").textContent =
                durationText(minutes);

            const blocks = row.querySelector(".blocks");
            blocks.replaceChildren();

            for (let i = 0; i < item.blocks; i++) {
                const block = document.createElement("div");
                block.className = "time-block";
                block.style.background =
                    categories[item.category];
                blocks.append(block);
            }

            current += minutes;
            total += minutes;
        });
    });

    let limit = toMinutes(day.sleep);

    if (limit === 0) limit = 1440;
    else if (limit < toMinutes(day.wake)) limit += 1440;

    const remaining = limit - current;

    document.getElementById("totalTime").textContent =
        "총 활동 시간: " + durationText(total || 0);

    document.getElementById("endTime").textContent =
        "종료 예정: " + formatTime(current);

    const result = document.getElementById("remainingTime");

    result.textContent = remaining >= 0
        ? "남은 시간: " + (durationText(remaining) || "0분")
        : "시간 초과: " + durationText(-remaining);

    result.style.color =
        remaining < 0 ? "#dc2626" : "#16a34a";
}

function renderTabs() {
    const tabs = document.getElementById("dateTabs");
    tabs.replaceChildren();

    for (let i = -2; i <= 4; i++) {
        const date = shiftedDate(currentDate, i);
        const day = new Date(date + "T12:00:00");
        const week = ["일", "월", "화", "수", "목", "금", "토"];

        const button = makeButton(
            (day.getMonth() + 1) + "/" +
            day.getDate() + " " + week[day.getDay()],
            () => switchDate(date)
        );

        if (date === currentDate) {
            button.className = "selected";
        }

        tabs.append(button);
    }
}

function render() {
    const day = getDay();

    document.getElementById("date").value = currentDate;
    document.getElementById("wakeTime").value = day.wake;
    document.getElementById("sleepTime").value = day.sleep;

    groups.forEach(group => {
        const list = document.getElementById(group);
        list.replaceChildren();

        day[group].forEach((item, index) => {
            list.append(createActivity(item, group, index));
        });
    });

    renderTabs();
    updateTimes();
}

function switchDate(date) {
    if (!date) return;

    save();
    currentDate = date;
    render();
    save();
}

document.getElementById("date").onchange = event => {
    switchDate(event.target.value);
};

document.getElementById("prevDate").onclick = () => {
    switchDate(shiftedDate(currentDate, -1));
};

document.getElementById("nextDate").onclick = () => {
    switchDate(shiftedDate(currentDate, 1));
};

document.getElementById("todayBtn").onclick = () => {
    switchDate(dateString(new Date()));
};

document.getElementById("wakeTime").oninput = event => {
    if (!event.target.value) return;

    getDay().wake = event.target.value;
    updateTimes();
    save();
};

document.getElementById("sleepTime").oninput = event => {
    if (!event.target.value) return;

    getDay().sleep = event.target.value;
    updateTimes();
    save();
};

document.querySelectorAll(".add").forEach(button => {
    button.onclick = () => {
        const group = button.dataset.group;

        const category = group === "opening" ? "시작" :
            group === "ending" ? "종료" : "성장";

        getDay()[group].push(
            activity("새 활동", category)
        );

        render();
        save();

        const last = document.getElementById(group)
            .lastElementChild.querySelector(".activity-name");

        last.focus();
        last.select();
    };
});

document.getElementById("copyYesterday").onclick = () => {
    const previous = database[shiftedDate(currentDate, -1)];

    if (!previous) {
        alert("어제 저장된 일정이 없습니다.");
        return;
    }

    if (!confirm("현재 일정을 어제 일정으로 교체할까요?")) return;

    database[currentDate] = JSON.parse(JSON.stringify(previous));

    render();
    save();
};

document.getElementById("resetDay").onclick = () => {
    if (!confirm("이 날짜의 일정을 초기화할까요?")) return;

    database[currentDate] = defaultDay();

    render();
    save();
};

document.getElementById("copySchedule").onclick = async () => {
    const day = getDay();
    let current = toMinutes(day.wake);
    let lines = [currentDate];

    groups.forEach(group => {
        day[group].forEach(item => {
            lines.push(
                formatTime(current) + " " +
                item.name + " (" + item.blocks * 30 + "분)"
            );
            current += item.blocks * 30;
        });
    });

    const text = lines.join("\n");

    try {
        await navigator.clipboard.writeText(text);
        alert("일정을 복사했습니다.");
    } catch {
        prompt("아래 일정을 복사하세요.", text);
    }
};

document.getElementById("exportData").onclick = () => {
    const blob = new Blob(
        [JSON.stringify(database, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "DailySystem-backup.json";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

document.getElementById("importData").onclick = () => {
    document.getElementById("importFile").click();
};

document.getElementById("importFile").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const data = JSON.parse(await file.text());

        const valid = data && typeof data === "object" &&
            !Array.isArray(data) &&
            Object.entries(data).every(([date, day]) =>
                /^\d{4}-\d{2}-\d{2}$/.test(date) &&
                day &&
                /^([01]\d|2[0-3]):[0-5]\d$/.test(day.wake) &&
                /^([01]\d|2[0-3]):[0-5]\d$/.test(day.sleep) &&
                groups.every(group =>
                    Array.isArray(day[group]) &&
                    day[group].every(item =>
                        item &&
                        typeof item.name === "string" &&
                        Object.hasOwn(categories, item.category) &&
                        Number.isInteger(item.blocks) &&
                        item.blocks >= 1 && item.blocks <= 48
                    )
                )
            );

        if (!valid) throw new Error("잘못된 백업");

        if (!confirm("전체 저장 기록을 백업 파일로 교체할까요?")) return;

        database = data;
        render();
        save();

    } catch {
        alert("올바른 DailySystem 백업 파일이 아닙니다.");
    } finally {
        event.target.value = "";
    }
};

render();
save();
if ("serviceWorker" in navigator) {
    navigator.serviceWorker
        .register("./sw.js")
        .catch(error => console.error(error));
}
// V1.1 영역별 기본 일정 저장

const TEMPLATE_KEY = "DailySystem_templates_v1";

let templates = {};

try {
    templates = JSON.parse(
        localStorage.getItem(TEMPLATE_KEY) || "{}"
    ) || {};
} catch {
    templates = {};
}

function cloneData(data) {
    return JSON.parse(JSON.stringify(data));
}

const originalDefaultDay = defaultDay;

defaultDay = function () {
    const day = originalDefaultDay();

    groups.forEach(group => {
        if (Array.isArray(templates[group])) {
            day[group] = cloneData(templates[group]);
        }
    });

    return day;
};

function saveTemplate(group) {
    const today = dateString(new Date());
    const source = cloneData(getDay()[group]);

    const labels = {
        opening: "OPENING",
        working: "WORKING",
        ending: "ENDING"
    };

    if (!confirm(
        labels[group] +
        " 기본 일정을 저장할까요?\n\n" +
        "오늘과 이후 날짜의 해당 영역이 변경됩니다.\n" +
        "이미 편집한 미래 일정도 변경됩니다.\n" +
        "과거 일정과 다른 영역은 유지됩니다."
    )) return;

    const newTemplates = cloneData(templates);
    const newDatabase = cloneData(database);

    newTemplates[group] = source;

    if (!newDatabase[today]) {
        newDatabase[today] = defaultDay();
    }

    Object.keys(newDatabase).forEach(date => {
        if (date >= today) {
            newDatabase[date][group] =
                cloneData(source);
        }
    });

    try {
        localStorage.setItem(
            TEMPLATE_KEY,
            JSON.stringify(newTemplates)
        );

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(newDatabase)
        );

        templates = newTemplates;
        database = newDatabase;

        render();
        save();

        alert(labels[group] + " 기본 일정 저장 완료");

    } catch {
        alert("저장 오류가 발생했습니다. 기록을 확인하세요.");
    }
}

groups.forEach(group => {
    const list = document.getElementById(group);
    const heading = list.parentElement.querySelector("h2");

    const button = makeButton(
        "기본 저장",
        () => saveTemplate(group)
    );

    button.className = "template-save";

    heading.classList.add("section-heading");
    heading.append(button);
});

// 기본 일정도 백업에 포함
document.getElementById("exportData").onclick = () => {
    const data = {
        version: 2,
        schedules: database,
        templates: templates
    };

    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "DailySystem-backup-v2.json";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// 기존 백업 복원 기능과 호환
const importInput = document.getElementById("importFile");
const originalImport = importInput.onchange;

importInput.onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const data = JSON.parse(await file.text());

        if (data.version !== 2) {
            return originalImport(event);
        }

        const validItem = item =>
            item &&
            typeof item.name === "string" &&
            Object.hasOwn(categories, item.category) &&
            Number.isInteger(item.blocks) &&
            item.blocks >= 1 && item.blocks <= 48;

        const validTime = value =>
            /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

        const valid = data.schedules &&
            data.templates &&
            typeof data.schedules === "object" &&
            typeof data.templates === "object" &&
            !Array.isArray(data.schedules) &&
            !Array.isArray(data.templates) &&
            Object.entries(data.schedules).every(
                ([date, day]) =>
                    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
                    day &&
                    validTime(day.wake) &&
                    validTime(day.sleep) &&
                    groups.every(group =>
                        Array.isArray(day[group]) &&
                        day[group].every(validItem)
                    )
            ) &&
            Object.entries(data.templates).every(
                ([group, items]) =>
                    groups.includes(group) &&
                    Array.isArray(items) &&
                    items.every(validItem)
            );

        if (!valid) throw new Error("잘못된 백업");

        if (!confirm("일정과 기본 설정을 모두 복원할까요?")) {
            return;
        }

        localStorage.setItem(
            TEMPLATE_KEY,
            JSON.stringify(data.templates)
        );

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(data.schedules)
        );

        database = data.schedules;
        templates = data.templates;

        render();
        save();

    } catch {
        alert("백업 복원에 실패했습니다.");
    } finally {
        event.target.value = "";
    }
};

// V1.2 자동 및 수동 갱신

const APP_VERSION = "1.2";

const updateBar = document.createElement("div");
updateBar.className = "update-bar";

const versionLabel = document.createElement("span");
versionLabel.textContent = "V" + APP_VERSION;

const updateButton = document.createElement("button");
updateButton.textContent = "↻ 갱신";
updateButton.className = "update-button";

updateBar.append(versionLabel, updateButton);
document.querySelector("header").prepend(updateBar);

let updateRegistration = null;
let reloading = false;
let hadController = Boolean(
    navigator.serviceWorker?.controller
);

if ("serviceWorker" in navigator) {

    navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
            if (!hadController) {
                hadController = true;
                return;
            }

            if (reloading) return;

            reloading = true;
            location.reload();
        }
    );

    navigator.serviceWorker.register("./sw.js", {
        updateViaCache: "none"
    }).then(registration => {

        updateRegistration = registration;

        return registration.update();

    }).catch(error => {
        console.error("업데이트 확인 실패", error);
    });

    document.addEventListener("visibilitychange", () => {
        if (
            document.visibilityState === "visible" &&
            navigator.onLine &&
            updateRegistration
        ) {
            updateRegistration.update().catch(console.error);
        }
    });
}

updateButton.onclick = async () => {

    if (!navigator.onLine) {
        alert("인터넷에 연결한 후 갱신하세요.");
        return;
    }

    updateButton.disabled = true;
    updateButton.textContent = "확인 중...";

    try {
        if (updateRegistration) {
            await updateRegistration.update();
        }

        location.reload();

    } catch {
        alert("갱신에 실패했습니다.");
        updateButton.disabled = false;
        updateButton.textContent = "↻ 갱신";
    }
};
