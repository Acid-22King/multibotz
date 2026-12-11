const siege = require("./siege_classic.js");
const growth = require("./growth.js");

module.exports = {
    ...siege,
    ...growth,
    mode: siege.mode,
    teams: siege.teams,
    siege: siege.siege,
    use_limited_waves: siege.use_limited_waves,
    room_setup: siege.room_setup
};