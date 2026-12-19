import { global } from "./global.js";

const launcher = document.getElementById("bot-panel-launcher");
const panel = document.getElementById("bot-admin-panel");
const openButton = document.getElementById("bot-panel-open");
const closeButton = document.getElementById("bot-panel-close");
const dragHandle = document.getElementById("bot-panel-drag-handle");
const rangeInput = document.getElementById("bot-panel-count");
const numberInput = document.getElementById("bot-panel-count-number");
const countOutput = document.getElementById("bot-panel-count-value");
const teamSelect = document.getElementById("bot-panel-team");
const followButton = document.getElementById("bot-panel-follow");
const autoFeedButton = document.getElementById("bot-panel-auto-feed");
const status = document.getElementById("bot-panel-status");

let followEnabled = false;
let autoFeedEnabled = false;
let dragState = null;

const setStatus = message => {
    status.textContent = message;
};

const setPanelOpen = isOpen => {
    panel.hidden = !isOpen;
    openButton.setAttribute("aria-expanded", String(isOpen));
};

const send = (...message) => {
    if (typeof global.socket?.talk !== "function" || global.socket.open === false) {
        setStatus("Connect to a game server before using these controls.");
        return false;
    }
    global.socket.talk(...message).catch(() => setStatus("Could not send the request."));
    return true;
};

const clampCount = value => Math.max(1, Math.min(1000, Math.trunc(Number(value) || 1)));

const updateCount = value => {
    const count = clampCount(value);
    rangeInput.value = String(count);
    numberInput.value = String(count);
    countOutput.value = String(count);
    countOutput.textContent = String(count);
};

rangeInput.addEventListener("input", () => updateCount(rangeInput.value));
numberInput.addEventListener("input", () => {
    if (numberInput.value !== "") updateCount(numberInput.value);
});
numberInput.addEventListener("change", () => updateCount(numberInput.value));

openButton.addEventListener("click", () => setPanelOpen(panel.hidden));
closeButton.addEventListener("click", () => setPanelOpen(false));

document.getElementById("bot-panel-spawn").addEventListener("click", () => {
    send("BP_PANEL_SPAWN", clampCount(numberInput.value), teamSelect.value, tankSelect.value);
});

followButton.addEventListener("click", () => {
    const nextValue = !followEnabled;
    if (!send("BP_PANEL_FOLLOW", nextValue)) return;
    followButton.disabled = true;
    setStatus("Updating follow…");
});

autoFeedButton.addEventListener("click", () => {
    const nextValue = !autoFeedEnabled;
    if (!send("BP_PANEL_AUTO_FEED", nextValue)) return;
    autoFeedButton.disabled = true;
    setStatus("Updating Auto Feed…");
});

document.getElementById("bot-panel-kill").addEventListener("click", () => {
    send("BP_PANEL_KILL");
});

window.addEventListener("botpanel:access", event => {
    const allowed = event.detail?.allowed === true;
    launcher.hidden = !allowed;
    panel.hidden = true;
    followEnabled = false;
    autoFeedEnabled = false;
    followButton.disabled = false;
    autoFeedButton.disabled = false;
    followButton.setAttribute("aria-pressed", "false");
    followButton.textContent = "FOLLOW: OFF";
    autoFeedButton.setAttribute("aria-pressed", "false");
    autoFeedButton.textContent = "AUTO FEED: OFF";
    if (allowed) setStatus("Ready. Spawned bots are owned by this connection.");
});

window.addEventListener("botpanel:result", event => {
    const { action, success, message, enabled } = event.detail || {};
    if (action === "follow") {
        followButton.disabled = false;
        if (success && typeof enabled === "boolean") {
            followEnabled = enabled;
            followButton.setAttribute("aria-pressed", String(followEnabled));
            followButton.textContent = `FOLLOW: ${followEnabled ? "ON" : "OFF"}`;
        }
    }
    if (action === "autoFeed") {
        autoFeedButton.disabled = false;
        if (success && typeof enabled === "boolean") {
            autoFeedEnabled = enabled;
            autoFeedButton.setAttribute("aria-pressed", String(autoFeedEnabled));
            autoFeedButton.textContent = `AUTO FEED: ${autoFeedEnabled ? "ON" : "OFF"}`;
        }
    }
    if (action === "kill" && success) {
        autoFeedEnabled = false;
        autoFeedButton.disabled = false;
        autoFeedButton.setAttribute("aria-pressed", "false");
        autoFeedButton.textContent = "AUTO FEED: OFF";
    }
    setStatus(message || "Request completed.");
});

dragHandle.addEventListener("pointerdown", event => {
    if (event.target.closest("button")) return;
    const rect = panel.getBoundingClientRect();
    dragState = { pointerId: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
    dragHandle.setPointerCapture(event.pointerId);
});

dragHandle.addEventListener("pointermove", event => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const left = Math.max(0, Math.min(window.innerWidth - panel.offsetWidth, event.clientX - dragState.x));
    const top = Math.max(0, Math.min(window.innerHeight - panel.offsetHeight, event.clientY - dragState.y));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.right = "auto";
});

const stopDragging = event => {
    if (dragState?.pointerId === event.pointerId) dragState = null;
};
dragHandle.addEventListener("pointerup", stopDragging);
dragHandle.addEventListener("pointercancel", stopDragging);

window.addEventListener("resize", () => {
    if (panel.hidden || !panel.style.left) return;
    const left = Math.max(0, Math.min(window.innerWidth - panel.offsetWidth, panel.offsetLeft));
    const top = Math.max(0, Math.min(window.innerHeight - panel.offsetHeight, panel.offsetTop));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
});
// ---- Tabs: Main / Customise ----
const tabBar = document.createElement("div");
tabBar.style.cssText = "display:flex;gap:6px;padding:8px 8px 0;";

const mainPage = document.createElement("div");
mainPage.id = "bot-panel-page-main";

const customPage = document.createElement("div");
customPage.id = "bot-panel-page-customise";
customPage.style.cssText = "min-height:120px;padding:14px;";
customPage.hidden = true;

// Move everything except the drag header into the Main page
[...panel.children].forEach(child => {
    if (child !== dragHandle && !child.contains(dragHandle)) mainPage.appendChild(child);
});

const makeTab = (label, page) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.textContent = label;
    tab.style.cssText = "flex:1;padding:6px 8px;border:1px solid #414141;border-radius:5px;color:#f4f4f4;background:#191919;font:700 11px inherit;cursor:pointer;";
    tab.addEventListener("click", () => {
        mainPage.hidden = page !== mainPage;
        customPage.hidden = page !== customPage;
        [mainTab, customTab].forEach(t => {
            t.style.background = t === tab ? "#303030" : "#191919";
            t.style.borderColor = t === tab ? "#aaa" : "#414141";
        });
    });
    return tab;
};

const mainTab = makeTab("Main", mainPage);
const customTab = makeTab("Customise", customPage);
mainTab.style.background = "#303030";
mainTab.style.borderColor = "#aaa";

tabBar.append(mainTab, customTab);
dragHandle.after(tabBar);
panel.append(mainPage, customPage);
// ---- TANKS dropdown ----
const tankField = document.createElement("label");
tankField.className = "bot-panel-field";
tankField.innerHTML = '<span>TANKS</span><select id="bot-panel-tank"><option value="basic">Basic</option></select>';
document.getElementById("bot-panel-spawn").before(tankField);
const tankSelect = document.getElementById("bot-panel-tank");
// ---- Make the Main tab scrollable ----
mainPage.style.maxHeight = "calc(100dvh - 170px)";
mainPage.style.overflowY = "auto";
mainPage.style.overscrollBehavior = "contain";
customPage.style.maxHeight = "calc(100dvh - 170px)";
customPage.style.overflowY = "auto";
// ---- FIRE button (beside BOT TOOLS) ----
const fireButton = document.createElement("button");
fireButton.type = "button";
fireButton.className = openButton.className;
fireButton.textContent = "FIRE: OFF";
fireButton.setAttribute("aria-pressed", "false");
fireButton.style.background = "#000";
fireButton.style.color = "#fff";
fireButton.style.margin = "0";
fireButton.style.zIndex = String(parseInt(getComputedStyle(launcher).zIndex) || 1000);
document.body.appendChild(fireButton);

let fireOn = false;
const setFireUi = on => {
    fireOn = on;
    fireButton.textContent = `FIRE: ${on ? "ON" : "OFF"}`;
    fireButton.setAttribute("aria-pressed", String(on));
    fireButton.style.background = "#000";
};
const placeFire = () => {
    fireButton.style.display = launcher.hidden ? "none" : "";
    if (launcher.hidden) return;
    const r = openButton.getBoundingClientRect();
    fireButton.style.top = `${r.top}px`;
    fireButton.style.right = `${window.innerWidth - r.left + 8}px`;
    fireButton.style.height = `${r.height}px`;
};
setInterval(placeFire, 500);
window.addEventListener("resize", placeFire);
placeFire();

fireButton.addEventListener("click", () => {
    const next = !fireOn;
    if (send("BP_PANEL_FIRE", next ? 1 : 0)) setFireUi(next);
});
window.addEventListener("botpanel:result", event => {
    const d = event.detail || {};
    if (d.action === "fire" && d.success === false) setFireUi(false);
});
window.addEventListener("botpanel:access", () => setFireUi(false));
// ---- Put FIRE inside the launcher, next to BOT TOOLS ----
launcher.insertBefore(fireButton, openButton);
fireButton.style.position = "static";
fireButton.style.display = "inline-block";
fireButton.style.marginRight = "8px";
fireButton.style.zIndex = "";
// ---- STATS in the Customise tab ----
const STAT_KEYS = [
    ["rld", "Reload"], ["pen", "Bullet Penetration"], ["str", "Bullet Health"],
    ["dam", "Bullet Damage"], ["spd", "Bullet Speed"], ["shi", "Shield Capacity"],
    ["atk", "Body Damage"], ["hlt", "Max Health"], ["rgn", "Shield Regeneration"],
    ["mob", "Movement Speed"]
];
const PRESETS = {
    Rammer: { shi: 9, atk: 9, hlt: 9, rgn: 9, mob: 9 },
    Damage: { rld: 9, pen: 9, str: 9, dam: 9, spd: 9 },
    Fair: { rld: 6, pen: 5, str: 5, dam: 6, spd: 4, shi: 4, atk: 4, hlt: 6, rgn: 4, mob: 4 }
};
const encodeBuild = values => STAT_KEYS.map(([k]) => Math.max(0, Math.min(9, Math.trunc(Number(values[k]) || 0)))).join(",");

const statsBox = document.createElement("div");
statsBox.style.cssText = "display:flex;flex-direction:column;gap:8px;";
const mkText = (text, size) => {
    const d = document.createElement("div");
    d.textContent = text;
    d.style.cssText = `font-weight:700;font-size:${size}px;color:#f4f4f4;margin-top:6px;`;
    return d;
};
const mkBtn = text => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.style.cssText = "padding:10px;border:1px solid #414141;border-radius:6px;color:#f4f4f4;background:#191919;font-weight:700;font-size:12px;cursor:pointer;";
    return b;
};
const statsMsg = document.createElement("div");
statsMsg.style.cssText = "font-size:11px;color:#bbb;min-height:14px;";

let chosenPreset = null;
const choiceRow = document.createElement("div");
choiceRow.style.cssText = "display:flex;gap:6px;";
const choiceButtons = {};
Object.keys(PRESETS).forEach(name => {
    const b = mkBtn(name);
    b.style.flex = "1";
    b.addEventListener("click", () => {
        chosenPreset = name;
        Object.entries(choiceButtons).forEach(([n, btn]) => {
            btn.style.background = n === name ? "#303030" : "#191919";
            btn.style.borderColor = n === name ? "#fff" : "#414141";
        });
    });
    choiceButtons[name] = b;
    choiceRow.appendChild(b);
});

const applyBtn = mkBtn("APPLY");
applyBtn.addEventListener("click", () => {
    if (!chosenPreset) { statsMsg.textContent = "Choose Rammer, Damage or Fair first."; return; }
    if (send("BP_PANEL_BUILD", encodeBuild(PRESETS[chosenPreset]))) statsMsg.textContent = `Applying ${chosenPreset}…`;
});

const customBox = document.createElement("div");
customBox.style.cssText = "display:flex;flex-direction:column;gap:6px;";
const customInputs = {};
STAT_KEYS.forEach(([key, label]) => {
    const row = document.createElement("label");
    row.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:10px;color:#f4f4f4;";
    const span = document.createElement("span");
    span.textContent = label;
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = "9";
    input.value = "0";
    input.style.cssText = "width:32px;padding:2px;background:#111;color:#fff;border:1px solid #414141;border-radius:5px;font-size:13px;text-align:center;";
    customInputs[key] = input;
    row.append(span, input);
    customBox.appendChild(row);
});
const applyCustomBtn = mkBtn("APPLY CUSTOM");
applyCustomBtn.addEventListener("click", () => {
    const values = {};
    STAT_KEYS.forEach(([k]) => values[k] = customInputs[k].value);
    if (send("BP_PANEL_BUILD", encodeBuild(values))) statsMsg.textContent = "Applying custom stats…";
});

statsBox.append(mkText("STATS", 14), choiceRow, applyBtn, mkText("CUSTOM SKILL POINTS (0-9 each)", 12), customBox, applyCustomBtn, statsMsg);
customPage.appendChild(statsBox);

window.addEventListener("botpanel:result", event => {
    const d = event.detail || {};
    if (d.action === "build") statsMsg.textContent = d.message || "Done.";
});
// ---- Apply message for incoming bots + RANDOM APPLY ----
const applyBtn2 = applyBtn.cloneNode(true);
applyBtn.replaceWith(applyBtn2);
const applyCustomBtn2 = applyCustomBtn.cloneNode(true);
applyCustomBtn.replaceWith(applyCustomBtn2);

let lastApplyText = "";
const sendBuild = (values, label) => {
    const n = clampCount(numberInput.value);
    if (!send("BP_PANEL_BUILD", encodeBuild(values))) return;
    lastApplyText = `${label} applied for incoming bots.`;
    statsMsg.textContent = lastApplyText;
};
applyBtn2.addEventListener("click", () => {
    if (!chosenPreset) { statsMsg.textContent = "Choose Rammer, Damage or Fair first."; return; }
    sendBuild(PRESETS[chosenPreset], chosenPreset);
});
applyCustomBtn2.addEventListener("click", () => {
    const values = {};
    STAT_KEYS.forEach(([k]) => values[k] = customInputs[k].value);
    sendBuild(values, "Custom stats");
});

const randomBtn = mkBtn("RANDOM APPLY");
applyBtn2.after(randomBtn);
randomBtn.addEventListener("click", () => {
    const values = {};
    STAT_KEYS.forEach(([k]) => {
        values[k] = Math.floor(Math.random() * 10);
        customInputs[k].value = String(values[k]);
    });
    sendBuild(values, "Random stats");
});

window.addEventListener("botpanel:result", event => {
    const d = event.detail || {};
    if (d.action === "build" && d.success !== false && lastApplyText) statsMsg.textContent = lastApplyText;
});
// ---- Searchable tank picker ----
tankSelect.style.display = "none";
const pickerWrap = document.createElement("div");
pickerWrap.style.cssText = "margin:4px 0 8px;";
const pickerBtn = document.createElement("button");
pickerBtn.type = "button";
pickerBtn.style.cssText = "width:100%;padding:10px;text-align:left;border:1px solid #414141;border-radius:6px;color:#f4f4f4;background:#191919;font-weight:700;font-size:13px;cursor:pointer;";
const pickerBox = document.createElement("div");
pickerBox.style.cssText = "display:none;margin-top:4px;border:1px solid #414141;border-radius:6px;background:#0d0d0d;padding:6px;";
const searchInput = document.createElement("input");
searchInput.type = "search";
searchInput.placeholder = "Search tanks…";
searchInput.style.cssText = "width:100%;box-sizing:border-box;padding:8px;margin-bottom:6px;background:#000;color:#fff;border:1px solid #414141;border-radius:5px;font-size:13px;";
const tankList = document.createElement("div");
tankList.style.cssText = "max-height:220px;overflow-y:auto;overscroll-behavior:contain;";
pickerBox.append(searchInput, tankList);
pickerWrap.append(pickerBtn, pickerBox);
tankField.after(pickerWrap);

let allTanks = [{ id: "basic", label: "Basic" }];
const pickTank = (id, label) => {
    tankSelect.innerHTML = "";
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = label;
    tankSelect.appendChild(opt);
    tankSelect.value = id;
    pickerBtn.textContent = `${label} ▾`;
    pickerBox.style.display = "none";
};
const renderTanks = () => {
    const q = searchInput.value.trim().toLowerCase();
    tankList.innerHTML = "";
    for (const t of [{ id: "random", label: "Random tank" }, ...allTanks]) {
        if (q && !t.label.toLowerCase().includes(q)) continue;
        const row = document.createElement("div");
        row.textContent = t.label;
        row.style.cssText = "padding:8px;font-size:13px;color:#f4f4f4;border-bottom:1px solid #222;cursor:pointer;";
        row.addEventListener("click", () => pickTank(t.id, t.label));
        tankList.appendChild(row);
    }
    if (!tankList.children.length) tankList.textContent = "No tanks found.";
};
pickerBtn.addEventListener("click", () => {
    const open = pickerBox.style.display === "none";
    pickerBox.style.display = open ? "block" : "none";
    if (open) {
        if (allTanks.length < 2) send("BP_PANEL_TANKS", 1);
        renderTanks();
    }
});
searchInput.addEventListener("input", renderTanks);
pickTank("basic", "Basic");

window.addEventListener("botpanel:result", event => {
    const d = event.detail || {};
    if (d.action !== "tanks" || typeof d.message !== "string") return;
    const list = d.message.split("|").map(s => {
        const i = s.indexOf(":");
        return i < 0 ? { id: s, label: s } : { id: s.slice(0, i), label: s.slice(i + 1) };
    }).filter(t => t.id);
    list.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
    allTanks = list;
    renderTanks();
    setStatus(`Loaded ${list.length} tanks.`);
});
window.addEventListener("botpanel:access", e => {
    if (e.detail?.allowed === true) send("BP_PANEL_TANKS", 1);
});
// ---- Bot name (top of Customise tab) ----
const nameBox = document.createElement("div");
nameBox.style.cssText = "display:flex;flex-direction:column;gap:6px;margin-bottom:10px;";
const nameInput = document.createElement("input");
nameInput.type = "text";
nameInput.maxLength = 25;
nameInput.placeholder = "botzer";
nameInput.style.cssText = "width:100%;box-sizing:border-box;padding:8px;background:#000;color:#fff;border:1px solid #414141;border-radius:5px;font-size:13px;";
const nameMsg = document.createElement("div");
nameMsg.style.cssText = "font-size:11px;color:#bbb;min-height:14px;";
const nameApply = mkBtn("APPLY NAME");
nameApply.addEventListener("click", () => {
    const text = nameInput.value.trim() || "botzer";
    if (send("BP_PANEL_NAME", text)) nameMsg.textContent = `Name set to "${text}" for current and new bots.`;
});
nameBox.append(mkText("BOT NAME", 14), nameInput, nameApply, nameMsg);
customPage.insertBefore(nameBox, customPage.firstChild);
