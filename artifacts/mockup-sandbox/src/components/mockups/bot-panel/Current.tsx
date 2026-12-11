import "./_group.css";

export function Current() {
  return (
    <main className="bot-preview-stage">
      <div className="bot-preview-unit">
        <button className="bot-preview-launcher" type="button">BOT TOOLS</button>
        <section
          className="bot-preview-panel bot-preview-panel--current"
          aria-label="Current bot controls"
        >
          <header className="bot-preview-header">
            <h2>Bot controls</h2>
            <button className="bot-preview-close" type="button" aria-label="Close">×</button>
          </header>
          <div className="bot-preview-content">
            <label className="bot-preview-field">
              <span>Bot count <output>10</output></span>
              <input type="range" min="1" max="1000" defaultValue="10" />
            </label>
            <label className="bot-preview-field">
              <span>Exact count</span>
              <input type="number" min="1" max="1000" defaultValue="10" />
            </label>
            <label className="bot-preview-field">
              <span>Team</span>
              <select defaultValue="blue">
                <option value="blue">BLUE TEAM</option>
                <option value="green">GREEN TEAM</option>
                <option value="red">RED TEAM</option>
                <option value="purple">PURPLE / MAGENTA TEAM</option>
              </select>
            </label>
            <button className="bot-preview-button" type="button">SPAWN</button>
            <button className="bot-preview-button" type="button" aria-pressed="false">FOLLOW: OFF</button>
            <button className="bot-preview-button bot-preview-danger" type="button">KILL ALL BOTS</button>
            <p className="bot-preview-status">Ready. Spawned bots belong to this connection.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
