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
