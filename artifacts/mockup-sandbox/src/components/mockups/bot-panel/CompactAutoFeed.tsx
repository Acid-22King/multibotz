import { useState } from "react";
import "./_group.css";

export function CompactAutoFeed() {
  const [follow, setFollow] = useState(false);
  const [autoFeed, setAutoFeed] = useState(false);
  const [count, setCount] = useState(10);
  const [team, setTeam] = useState("blue");

  return (
    <main className="bot-preview-stage">
      <div className="bot-preview-unit">
        <button className="bot-preview-launcher bot-preview-launcher--compact" type="button">BOT TOOLS</button>
        <section
          className="bot-preview-panel bot-preview-panel--compact"
          aria-label="Compact bot controls"
        >
          <header className="bot-preview-header">
            <h2>BOT CONTROLS</h2>
            <button className="bot-preview-close" type="button" aria-label="Close">×</button>
          </header>
          <div className="bot-preview-content">
            <label className="bot-preview-field">
              <span>COUNT <output>{count}</output></span>
              <input
                type="range"
                min="1"
                max="1000"
                value={count}
                onChange={event => setCount(Number(event.target.value))}
              />
            </label>
            <label className="bot-preview-field">
              <span>EXACT COUNT</span>
              <input
                type="number"
                min="1"
                max="1000"
                value={count}
                onChange={event => setCount(Math.max(1, Math.min(1000, Number(event.target.value) || 1)))}
              />
            </label>
            <label className="bot-preview-field">
              <span>TEAM</span>
              <select value={team} onChange={event => setTeam(event.target.value)}>
                <option value="blue">BLUE TEAM</option>
                <option value="green">GREEN TEAM</option>
                <option value="red">RED TEAM</option>
                <option value="purple">PURPLE / MAGENTA</option>
              </select>
            </label>
            <button className="bot-preview-button" type="button">SPAWN</button>
            <button
              className="bot-preview-button"
              type="button"
              aria-pressed={follow}
              onClick={() => setFollow(value => !value)}
            >
              FOLLOW: {follow ? "ON" : "OFF"}
            </button>
            <button
              className="bot-preview-button"
              type="button"
              aria-pressed={autoFeed}
              onClick={() => setAutoFeed(value => !value)}
            >
              AUTO FEED: {autoFeed ? "ON" : "OFF"}
            </button>
            <button className="bot-preview-button bot-preview-danger" type="button">KILL ALL BOTS</button>
            <p className="bot-preview-status">Auto Feed replaces dead panel bots.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
