 class gameHandler {
    constructor() {
        this.loopCounter = 0;
        this.loophealCounter = 0;
        this.bots = [];
        this.panelBots = new Set();
        this.foods = [];
        this.nestFoods = [];
        this.enemyFoods = [];
        this.auraCollideTypes = ["miniboss", "tank", "food", "crasher"]
        this.naturallySpawnedBosses = [];
        this.bossTimer = 0;
        this.active = false;
    }
    checkUsers = () => global.gameManager.clients.length >= 1;
    // Collision stuff
    collide = (instance, other) => {

        // Fast exit for noclip or ghosts
        if (instance.noclip || other.noclip) return 0;

        // Emit collision events
        instance.emit("collide", { body: instance, instance, other });
        other.emit("collide", { body: other, instance: other, other: instance });
        // Custom tick handlers for bullet entities
        if (instance.tickHandler) instance.tickHandler(instance, instance, other);
        if (other.tickHandler) other.tickHandler(other, other, instance);

        if (instance.settings.no_collisions || 
            instance.master.master.settings.no_collisions || 
            other.settings.no_collisions || 
            other.master.master.settings.no_collisions
        )  return 0;

        // Ghost checks (merged for less code repetition)
        for (const obj of [instance, other]) {
            if (obj.isGhost || obj.isDead()) {
                if (obj.isInGrid) {
                    obj.destroy();
                }
                return 0;
            }
        }

        // Fast exit for inactive or invisible entities
        if (
            (instance.isArenaCloser && !instance.alpha) ||
            (other.isArenaCloser && !other.alpha)
        ) return 0;

        // Fast exit for wall-vs-wall with never-collide
        if (
            instance.settings.hitsOwnType === "never" &&
            other.settings.hitsOwnType === "never" &&
            instance.team === other.team &&
            instance.type === "wall" && other.type === "wall"
        ) return;
        switch (true) {
            case instance.isPortal || other.isPortal:
                let [portal, otherBody] = instance.isPortal ? [instance, other] : [other, instance];

                if (portal.settings.destination && otherBody.isPlayer && otherBody.socket) {
                    global.gameManager.socketManager.sendToServer(otherBody.socket, portal.settings.destination);
                } else if (["bullet", "drone", "trap", "satellite"].includes(otherBody.type)) {
                    if (otherBody.master !== portal) otherBody.kill();
                } else if (!["wall", "aura"].includes(otherBody.type)) advancedcollide(portal, otherBody, false, false);
                break;
            case instance.type === "wall" || other.type === "wall":
                if (instance.type === "wall" && other.type === "wall") return;
                if (instance.type === "aura" || other.type === "aura") return;
                if (instance.type === "satellite" || other.type === "satellite") return;
                let wall = instance.type === "wall" ? instance : other;
                let entity = instance.type === "wall" ? other : instance;
                if (entity.isArenaCloser || (entity.isArenaCloser !== false && entity.master.isArenaCloser)) return;
                switch (wall.shape) {
                    case 4:
                        switch (wall.walltype) {
                            case 1:
                                mazewallcollide(wall, entity);
                                break;
                            default:
                                mazewallcustomcollide(wall, entity);
                                break;
                        }
                        break;
                    default:
                        mooncollide(wall, entity);
                        break;
                }
                break;
            case instance.team === other.team &&
                (instance.settings.hitsOwnType === "pushOnlyTeam" ||
                    other.settings.hitsOwnType === "pushOnlyTeam"):
                {
                    let pusher = instance.settings.hitsOwnType === "pushOnlyTeam" ? instance : other;
                    let entity = instance.settings.hitsOwnType === "pushOnlyTeam" ? other : instance;
                    // Dominator / Mothership collisions
                    if (
                        instance.settings.hitsOwnType === other.settings.hitsOwnType ||
                        entity.settings.hitsOwnType === "never"
                    ) return;
                    let a = 1 + 10 / (Math.max(entity.velocity.length, pusher.velocity.length) + 10);
                    advancedcollide(pusher, entity, false, false, a);
                }
                break;
            case instance.team === other.team &&
                (instance.settings.hitsOwnType === "droneCollision" &&
                    other.settings.hitsOwnType === "droneCollision"):
                {
                    let a = 1 + 10 / (Math.max(instance.velocity.length, other.velocity.length));
                    firmcollide(instance, other, a);
                }
                break;
            case (instance.type === "crasher" && other.type === "food" && instance.team === other.team) ||
                (other.type === "crasher" && instance.type === "food" && other.team === instance.team):
                firmcollide(instance, other);
                break;
            case instance.team !== other.team ||
                (instance.team === other.team && (instance.healer && instance.master.id !== other.id) || (other.healer && other.master.id !== instance.id)):
                // Exits if the aura is not hitting a boss, tank, food, or crasher
                if (instance.type === "aura") {
                    if (!(this.auraCollideTypes.includes(other.type))) return;
                } else if (other.type === "aura") {
                    if (!(this.auraCollideTypes.includes(instance.type))) return;
                }
                advancedcollide(instance, other, true, true);
                break;
            case instance.settings.hitsOwnType == "never" ||
                other.settings.hitsOwnType == "never":
                break;
            case instance.settings.hitsOwnType === other.settings.hitsOwnType:
                switch (instance.settings.hitsOwnType) {
                    case "assembler": {
                        if (instance.assemblerLevel == null) instance.assemblerLevel = 1;
                        if (other.assemblerLevel == null) other.assemblerLevel = 1;
                        const [target1, target2] = (instance.id > other.id) ? [instance, other] : [other, instance];
                        if (
                            target2.assemblerLevel >= 10 || target1.assemblerLevel >= 10 ||
                            target1.isDead() || target2.isDead() ||
                            (target1.parent.id !== target2.parent.id &&
                                target1.parent.id != null &&
                                target2.parent.id != null)
                        ) {
                            advancedcollide(instance, other, false, false); // continue push
                            break;
                        }
                        const better = (state) => (target1[state] > target2[state] ? target1[state] : target2[state]);
                        target1.assemblerLevel = Math.min(target2.assemblerLevel + target1.assemblerLevel, 10);
                        target1.SIZE = better("SIZE") * 1.15;
                        target1.SPEED = better("SPEED") * 0.9;
                        target1.HEALTH = better("HEALTH") * 1.2;
                        target1.health.amount = target1.health.max;
                        target1.DAMAGE = better("DAMAGE") * 1.1;
                        target2.kill();
                        target1.refreshBodyAttributes();
                        for (let i = 0; i < 10; ++i) {
                            const o = new Entity(target1, target1);
                            o.define("assemblerEffect");
                            o.team = target1.team;
                            o.color = target1.color;
                            o.SIZE = target1.SIZE / 1.5;
                            o.velocity = new Vector((Math.random() - 0.5) * 25, (Math.random() - 0.5) * 15);
                            o.refreshBodyAttributes();
                            o.life();
                        }
                    } // don't break
                    case "push":
                        advancedcollide(instance, other, false, false);
                        break;
                    case "hard":
                        firmcollide(instance, other);
                        break;
                    case "hardWithBuffer":
                        firmcollide(instance, other, 30);
                        break;
                    case "hardOnlyTanks":
                        if (
                            instance.type === "tank" &&
                            other.type === "tank" &&
                            !instance.isDominator &&
                            !other.isDominator
                        ) {
                            switch (Config.train) {
                                case true:
                                    firmcollidehard(instance, other, 20);
                                    break;
                                default: 
                                    firmcollide(instance, other);
                                    break;
                            }
                            
                        };
                        break;
                    case "hardOnlyBosses":
                        if (instance.type === other.type && instance.type === "miniboss") {
                            firmcollide(instance, other); 
                        }
                        break;
                    case "repel":
                        simplecollide(instance, other);
                        break;
                }
                break;
        }
    };

    gameloop() {
        logs.loops.tally();
        logs.master.set();

        // Do entities life
        logs.entities.set();
        grid.clear();
        global.viewGrid.clear();
        for (const instance of entities.values()) {
            if (instance.contemplationOfMortality() === 1) {
                if (Config.outbreak && !instance.zombified && (instance.isPlayer || instance.isBot)) {
                    instance.zombified = true;
                    instance.settings.no_collisions = true;
                    instance.alpha = 0;
                    instance.takeSelfie();
                    Config.outbreak_functions.zombify(instance);
                } else instance.destroy();
                continue;
            }

            // Reset collision array once at the beginning
            instance.collisionArray = [];

            // Handle physics only if not bonded
            if (instance.bond == null) {
                // Resolve the physical behavior from the last collision cycle.
                logs.physics.set();
                instance.physics();
                logs.physics.mark();
            }

            if (instance.activation.active || instance.isPlayer) {
                logs.entities.tally();
                // Think about my actions.
                logs.life.set();
                instance.life();
                logs.life.mark();
                // Take a selfie.
                logs.selfie.set();
                instance.takeSelfie();
                logs.selfie.mark();
                // Apply friction.
                instance.friction();
                instance.confinementToTheseEarthlyShackles();
            }

            // Update axis-aligned bounding box
            instance.updateAABB(instance.activation.active);
            // Check collisions.
            logs.collide.set();
            if (instance.isInGrid) {
                for (const other of grid.query(instance.minX, instance.minY, instance.maxX, instance.maxY).values()) {
                    this.collide(instance, other);
                }
                grid.insert(instance, instance.minX, instance.minY, instance.maxX, instance.maxY);
            } else {
                global.viewGrid.insert(instance, instance.minX, instance.minY, instance.maxX, instance.maxY);
            }
            logs.collide.mark();
            if ((instance.touchingSizeWall === false || instance.collisionArray.length === 0) && instance.originalSize) {
                instance.SIZE = instance.originalSize;
                instance.originalSize = undefined;
            }
            if ((instance.touchingFovWall === false || instance.collisionArray.length === 0) && instance.originalFov) {
                instance.FOV = instance.originalFov;
                instance.originalFov = undefined;
            }
            // Check whether we want to live.
            logs.activation.set();
            instance.activation.update();
            logs.activation.mark();

            instance.emit("tick", { body: instance });
        }
        logs.entities.mark();
        logs.master.mark();
        // Update lastCycle only once
        global.gameManager.room.lastCycle = util.time();
        for (let i = 0; i < global.gameManager.clients.length; i++) {
            let client = global.gameManager.clients[i];
            if (client.status.readyToBroadcast) {
                client.view.gazeUpon();
            }
        }
    };

    foodloop() {
        if (global.gameManager.arenaClosed) return;

        // Helper to pick a type from a weighted set
        const pickFromChanceSet = (set) => {
            while (Array.isArray(set)) {
                set = set[ran.chooseChance(...set.map(e => e[0]))][1];
            }
            return set;
        };

        // Helper to spawn a food entity
        const spawnFoodEntity = (tile, layeredSet) => {
            const o = new Entity(tile);
            const type = pickFromChanceSet(layeredSet);
            o.define(type);
            o.facing = ran.randomAngle();
            o.team = TEAM_ENEMIES;
            o.isFood = true;
            return o;
        };

        if (Math.random() >= 0.1) return; // 1/10 chance to spawn food

        let totalFoods = 1;
        if (Math.random() < 0.2) { // 1/5 chance to spawn a group
            totalFoods = 1 + Math.floor(Math.random() * Config.food_group_cap);
        }

        // Helper for cleanup interval
        const setupCleanup = (arr, o) => {
            const loop = setInterval(() => {
                if (o.isDead()) {
                    util.remove(arr, arr.indexOf(o));
                    clearInterval(loop);
                }
            }, 1500);
        };

        // Nest food/enemy spawn
        if (Math.random() < 1 / 3 && global.gameManager.room.spawnable[TEAM_ENEMIES]) {
            // Enemy spawn
            if (Config.classic_food && Math.random() < 1 / 3 && this.enemyFoods.length < Config.enemy_cap_nest) {
                const tile = ran.choose(global.gameManager.room.spawnable[TEAM_ENEMIES]).randomInside();
                const o = spawnFoodEntity(tile, Config.classic_enemy_types_nest);
                this.enemyFoods.push(o);
                setupCleanup(this.enemyFoods, o);
            }
            // Nest food spawn
            if (this.nestFoods.length < Config.food_cap_nest) {
                const tile = ran.choose(global.gameManager.room.spawnable[TEAM_ENEMIES]).randomInside();
                for (let i = 0; i < totalFoods; i++) {
                    if (Config.classic_food) {
                        const o = spawnFoodEntity(tile, Config.classic_food_types_nest);
                        this.nestFoods.push(o);
                        setupCleanup(this.nestFoods, o);
                    } else {
                        const o = spawnFoodEntity(tile, Config.food_types_nest);
                        this.nestFoods.push(o);
                        setupCleanup(this.nestFoods, o);
                    }
                }
            }
        } else if (this.foods.length < Config.food_cap) {
            // Regular food spawn
            const tile = ran.choose(global.gameManager.room.spawnableDefault).randomInside();
            for (let i = 0; i < totalFoods; i++) {
                if (Config.classic_food) {
                    const o = spawnFoodEntity(tile, Config.classic_food_types);
                    this.foods.push(o);
                    setupCleanup(this.foods, o);
                } else {
                    const o = spawnFoodEntity(tile, Config.food_types);
                    this.foods.push(o);
                    setupCleanup(this.foods, o);
                }
            }
        }
    }

    regenHealthAndShield() {
        for (let instance of entities.values()) {
            if (instance.shield.max) {
                instance.shield.regenerate();
            }
            if (instance.health.amount) {
                instance.health.regenerate(instance.shield.max && instance.shield.max === instance.shield.amount);
            }
        }
    };
    
    maintainloop = () => {   
    // Upgrade bots' skill
        for (let i = 0; i < this.bots.length; i++) {
            let o = this.bots[i];
            if (o.skill.level < Config.level_cap && o.skill.level >= Config.bot_start_level) {
                o.skill.score += Config.bot_xp_gain;            
            }
        }
        // Spawn bosses
        if (this.checkUsers() && Config.enable_bosses && !this.naturallySpawnedBosses.length && this.bossTimer++ > Config.boss_spawn_cooldown) {
            this.bossTimer = -Config.boss_spawn_delay - 2;
            let selection = Config.boss_types[ran.chooseChance(...Config.boss_types.map((selection) => selection.chance))],
                amount = ran.chooseChance(...selection.amount) + 1;
            if (selection.message) {
                global.gameManager.socketManager.broadcast(selection.message);
            }
            global.gameManager.socketManager.broadcast(amount > 1 ? "Visitors are coming." : "A visitor is coming.");
            setSyncedTimeout(() => {
                let names = ran.chooseBossName(selection.nameType, amount);

                for (let i = 0; i < amount; i++) {
                    let spot, attempts = 30, name = names[i];
                    do {
                        spot = getSpawnableArea(TEAM_ENEMIES, global.gameManager); 
                    } while (attempts-- && dirtyCheck(spot, 500));

                    let boss = new Entity(spot);
                    boss.define(selection.bosses.sort(() => 0.5 - Math.random())[i % selection.bosses.length]);
                    boss.team = TEAM_ENEMIES;
                    boss.isBoss = true;
                    if (name) {
                        boss.name = name;
                    }

                    this.naturallySpawnedBosses.push(boss);
                    boss.on("dead", () => util.remove(this.naturallySpawnedBosses, this.naturallySpawnedBosses.indexOf(boss)));
                }

                global.gameManager.socketManager.broadcast(`${util.listify(names)} ha${names.length == 1 ? "s" : "ve"} arrived!`);
            }, Config.boss_spawn_delay * 30);
        }
    };

    quickMaintainLoop = () => {
    // Auto get score
        for (let i = 0; i < this.bots.length; i++) {
            let o = this.bots[i];
            o.skill.maintain();
            const panelBuild = o.botPanelOwner?.botPanelBuild;
            if (panelBuild) {
                o.botPanelSpent = o.botPanelSpent || {};
                let pick = null, pickRatio = 0;
                for (const key in panelBuild) {
                    const ratio = (panelBuild[key] - (o.botPanelSpent[key] || 0)) / panelBuild[key];
                    if (ratio > pickRatio) { pick = key; pickRatio = ratio; }
                }
                if (pick) {
                    if (o.skillUp(pick)) o.botPanelSpent[pick] = (o.botPanelSpent[pick] || 0) + 1;
                    else if (o.skill.points > 0) o.botPanelSpent[pick] = panelBuild[pick];
                }
            } else {
                o.skillUp(["atk", "hlt", "spd", "str", "pen", "dam", "rld", "mob", "rgn", "shi"][ran.chooseChance(...Config.bot_skill_upgrade_chances)]);
            }
            o.refreshSkills();
            if (o.leftoverUpgrades && o.upgrade(ran.irandomRange(0, o.upgrades.length))) {
                o.leftoverUpgrades--;
            }
        }
        // Add new bots if arena is open
        if (!global.gameManager.arenaClosed && !global.cannotRespawn && this.bots.filter(b => !b.botPanelOwner).length < Config.bot_cap) {
            let team = Config.mode === "tdm" || Config.mode === "tag" ? getWeakestTeam(global.gameManager) : undefined,
                limit = 20, // give up after 20 attempts and just pick whatever is currently chosen
                loc;
            do {
                loc = getSpawnableArea(team, global.gameManager);
            } while (limit-- && dirtyCheck(loc, 50, global.gameManager))

            this.spawnBots(loc, team);
        }
    }

spawnPanelBots(socket, count, team, tank = "basic") {
    if (![TEAM_RED, TEAM_GREEN, TEAM_BLUE, TEAM_PURPLE].includes(team)) {
        return { success: false, message: "Choose one of the four supported teams." };
    }
    if (!socket.botPanelBots) socket.botPanelBots = new Set();
    for (const bot of this.panelBots) {
        if (!bot || bot.isDead()) {
            this.panelBots.delete(bot);
            bot?.botPanelOwner?.botPanelBots?.delete(bot);
        }
    }
    const pendingRespawns = (global.gameManager?.socketManager?.clients || []).reduce(
        (total, owner) => total + (owner.botPanelAutoFeed ? (owner.botPanelRespawnQueue?.length || 0) : 0),
        0
    );
    if (this.panelBots.size + pendingRespawns + count > 1000) {
        return { success: false, message: "A maximum of 1000 panel bots, including Auto Feed respawns, is allowed across this server." };
    }
    if (global.gameManager.arenaClosed || global.cannotRespawn) {
        return { success: false, message: "Bots cannot be spawned while the arena is closed." };
    }
    for (let i = 0; i < count; i++) {
        let loc, limit = 20;
        do {
            loc = getSpawnableArea(team, global.gameManager);
        } while (limit-- && dirtyCheck(loc, 50, global.gameManager));
        socket.botPanelTank = tank; this.spawnBots(loc, team, socket, this.resolvePanelTank(tank));
    }
    return { success: true, message: `Spawned ${count} botzer bot${count === 1 ? "" : "s"}.` };
}

    setPanelBotsAutoFeed(socket, enabled) {
        if (!socket) return 0;
        socket.botPanelAutoFeed = enabled === true;
        if (!socket.botPanelAutoFeed) {
            this.clearPanelBotAutoFeed(socket);
        } else if (!Array.isArray(socket.botPanelRespawnQueue)) {
            socket.botPanelRespawnQueue = [];
        }
        return [...(socket.botPanelBots || [])].filter(bot => bot && !bot.isDead()).length;
    }

    clearPanelBotAutoFeed(socket) {
        if (!socket) return;
        socket.botPanelAutoFeed = false;
        if (Array.isArray(socket.botPanelRespawnQueue)) socket.botPanelRespawnQueue.length = 0;
        if (socket.botPanelRespawnTimer) clearTimeout(socket.botPanelRespawnTimer);
        socket.botPanelRespawnTimer = null;
    }

    schedulePanelBotRespawns(socket, delay = 50) {
        if (!socket?.botPanelAutoFeed || socket.botPanelRespawnTimer) return;
        socket.botPanelRespawnTimer = setTimeout(() => {
            socket.botPanelRespawnTimer = null;
            if (!socket.botPanelAutoFeed) {
                this.clearPanelBotAutoFeed(socket);
                return;
            }
            const queue = socket.botPanelRespawnQueue || [];
            if (!queue.length) return;
            if (global.gameManager.arenaClosed || global.cannotRespawn) {
                this.schedulePanelBotRespawns(socket, 1000);
                return;
            }

            let spawned = 0;
            while (queue.length && spawned < 25 && this.panelBots.size < 1000) {
                const team = queue[0];
                if (![TEAM_RED, TEAM_GREEN, TEAM_BLUE, TEAM_PURPLE].includes(team)) {
                    queue.shift();
                    continue;
                }
                let loc, limit = 20;
                do {
                    loc = getSpawnableArea(team, global.gameManager);
                } while (limit-- && dirtyCheck(loc, 50, global.gameManager));
                queue.shift();
                this.spawnBots(loc, team, socket, this.resolvePanelTank(socket.botPanelTank));
                spawned++;
            }
            if (queue.length) {
                this.schedulePanelBotRespawns(socket, this.panelBots.size >= 1000 ? 1000 : 50);
            }
        }, delay);
        socket.botPanelRespawnTimer.unref?.();
    }

    setPanelBotsFollowing(socket, enabled) {
        socket.botPanelFollowing = enabled;
        let count = 0;
        for (const bot of socket.botPanelBots || []) {
            if (!bot || bot.isDead()) continue;
            this.syncPanelBotFollow(bot);
            count++;
        }
        return count;
    }
    setPanelBotsFire(socket, enabled) {
        socket.botPanelFire = enabled;
        let count = 0;
        for (const bot of socket.botPanelBots || []) {
            if (!bot || bot.isDead()) continue;
            this.syncPanelBotFollow(bot);
            count++;
        }
        return count;
    }

    setPanelBotsBuild(socket, text) {
        const keys = ["rld", "pen", "str", "dam", "spd", "shi", "atk", "hlt", "rgn", "mob"];
        const nums = text.split(",").map(Number);
        const build = {};
        keys.forEach((k, i) => { if (nums[i] > 0) build[k] = nums[i]; });
        socket.botPanelBuild = Object.keys(build).length ? build : null;
        let count = 0;
        for (const bot of socket.botPanelBots || []) {
            if (!bot || bot.isDead()) continue;
            bot.botPanelSpent = {};
            count++;
        }
        return count;
    }
    getPanelTankList() {
        if (this.panelTankCache) return this.panelTankCache;
        const ids = [], seen = new Set(["basic"]), queue = ["basic"];
        while (queue.length) {
            const id = queue.shift();
            if (!Class[id]) continue;
            ids.push(id);
            for (const key of Object.keys(Class[id])) {
                if (!key.startsWith("UPGRADES_TIER_") || !Array.isArray(Class[id][key])) continue;
                for (const next of Class[id][key]) {
                    if (typeof next === "string" && next !== "healer" && !seen.has(next)) {
                        seen.add(next);
                        queue.push(next);
                    }
                }
            }
        }
        if (ids.length > 1) this.panelTankCache = ids;
        return ids;
    }

    resolvePanelTank(tank) {
        if (tank !== "random") return tank;
        const ids = this.getPanelTankList();
        return ids[Math.floor(Math.random() * ids.length)] || "basic";
    }
    setPanelBotsName(socket, name) {
        socket.botPanelName = name;
        let count = 0;
        for (const bot of socket.botPanelBots || []) {
            if (!bot || bot.isDead()) continue;
            bot.name = name;
            count++;
        }
        return count;
    }
    despawnPanelBots(socket) {
        this.clearPanelBotAutoFeed(socket);
        let count = 0;
        for (const bot of socket.botPanelBots || []) {
            if (bot && !bot.isDead()) {
                bot.kill();
                bot.destroy();
                count++;
            }
        }
        socket.botPanelBots?.clear();
        socket.botPanelFollowing = false;
        return count;
    }

    killAllPanelBots() {
        let count = 0;
        for (const socket of global.gameManager?.socketManager?.clients || []) {
            const wasEnabled = socket.botPanelAutoFeed;
            this.clearPanelBotAutoFeed(socket);
            if (wasEnabled && socket.status?.verified) {
                socket.talk(
                    "BP_PANEL_RESULT",
                    "autoFeed",
                    true,
                    "Auto Feed disabled because all panel bots were removed.",
                    false
                );
            }
        }
        for (const bot of this.panelBots) {
            bot?.botPanelOwner?.botPanelBots?.delete(bot);
            if (bot && !bot.isDead()) {
                bot.kill();
                bot.destroy();
                count++;
            }
        }
        this.panelBots.clear();
        return count;
    }

    applyPanelBotTeam(bot) {
        if (!Number.isInteger(bot.botPanelTeam)) return;
        const color = getTeamColor(bot.botPanelTeam);
        bot.team = bot.botPanelTeam;
        bot.color.base = color;
        bot.leaderboardColor = color;
        bot.minimapColor = color;
    }

    syncPanelBotFollow(bot) {
        const ownerSocket = bot.botPanelOwner;
        if (!ownerSocket) return;
        this.applyPanelBotTeam(bot);

        if (!ownerSocket.botPanelFollowing && !ownerSocket.botPanelFire) {

            if (bot.botPanelFollowController && bot.controllers) {
                bot.controllers = bot.controllers.filter(
                    controller => controller !== bot.botPanelFollowController
                );
            }
            delete bot.botPanelFollowController;
            return;
        }

        if (!bot.botPanelFollowController) {
            bot.botPanelFollowController = {
                think: () => {
                    const player = ownerSocket.player;
                    const playerBody = player?.body;

                    if (!playerBody || (playerBody.isDead && playerBody.isDead())) return {};

                    // Following must not change the team selected in the panel.
                    this.applyPanelBotTeam(bot);

                    // 2. Base crosshair coordinates
                    const target = player.target || { x: 0, y: 0 };
                    let x = playerBody.x + target.x;
                    let y = playerBody.y + target.y;

                    // 3. Formation spread
                    const botId = bot.id || Math.random();
                    const spreadRadius = Math.max(40, (bot.size || 20) * 1.5);
                    const angle = (botId % 12) * (Math.PI / 6);
                    x += Math.cos(angle) * spreadRadius;
                    y += Math.sin(angle) * spreadRadius;

                    // 4. Centered room bounds check
                    const room = global.gameManager?.room;
                    if (room && Number.isFinite(room.width) && Number.isFinite(room.height)) {
                        const halfW = room.width / 2;
                        const halfH = room.height / 2;
                        x = Math.max(-halfW, Math.min(halfW, x));
                        y = Math.max(-halfH, Math.min(halfH, y));
                    }

                    const isFiring = ownerSocket.botPanelFire === true;

                    bot.target = { x, y };
                    if (bot.control) {
                        bot.control.target = { x: playerBody.x + target.x - bot.x, y: playerBody.y + target.y - bot.y };
                        bot.control.fire = isFiring;
                        bot.control.main = isFiring;
                        
                    }

                    return { 
                        goal: ownerSocket.botPanelFollowing ? { x, y } : { x: bot.x, y: bot.y },
                        target: { x: playerBody.x + target.x - bot.x, y: playerBody.y + target.y - bot.y },
                        power: 1,
                        fire: isFiring,
                        main: isFiring,
                    };
                }
            };
        }

        bot.controllers = [bot.botPanelFollowController];
}

spawnBots(loc, team, panelOwner = null, tank = null) {
        
        let botName = panelOwner ? (panelOwner.botPanelName || "botzer") : Config.bot_name_prefix + ran.chooseBotName();
let o = new Entity(loc);
        o.define(tank || Config.spawn_class);
        o.define({ CONTROLLERS: ["nearestDifferentMaster"] }, false, false, false);
        o.refreshBodyAttributes();
        o.isBot = true;
        o.name = botName;
        if (panelOwner) {
            o.botPanelOwner = panelOwner;
            o.botPanelTeam = team;
            panelOwner.botPanelBots = panelOwner.botPanelBots || new Set();
            panelOwner.botPanelBots.add(o);
            this.panelBots.add(o);
        }
        
        o.invuln = true;
        o.leftoverUpgrades = tank ? 0 : ran.chooseChance(...Config.bot_class_upgrade_chances);
        let color = Config.random_body_colors ? Math.floor(Math.random() * 20) : team != null ? getTeamColor(team) : "red";
        o.color.base = color;
        o.leaderboardColor = color;
        o.minimapColor = color;
        o.skill.reset();
        let leveling = setInterval(() => {
            if (o.skill.level < Config.bot_start_level) {
                o.skill.score += o.skill.levelScore;
                o.skill.maintain();
            } else clearInterval(leveling);
        }, 100)
        o.refreshBodyAttributes();
        if (panelOwner) this.applyPanelBotTeam(o);
        else if (team != null) o.team = team;
        this.bots.push(o);
        if (Config.tag) Config.tag_data.addBot(o), global.nextTagBotTeam = null;
        setTimeout(() => {
            // allow them to move
            let CC = Class[o.defs[0]];
            if (!CC) CC = {};
            o.controllers = [];
            o.define({
                CONTROLLERS: CC.CONTROLLERS ? [...Class.bot.CONTROLLERS, ...CC.CONTROLLERS] : Class.bot.CONTROLLERS,
                FACING_TYPE: CC.FACING_TYPE ? CC.FACING_TYPE : Class.bot.FACING_TYPE,
                AI: Class.bot.AI
            }, false, true, false)
            if (panelOwner) this.applyPanelBotTeam(o);
            this.syncPanelBotFollow(o);
            if (CC && CC.HEALING_TANK) {
                o.controllers = [];
                o.define({
                    CONTROLLERS: ["healTeamMasters", "minion", ["wanderAroundMap", { replicatePlayerMovement: true, lookAtGoal: true }]],
                    FACING_TYPE: CC.FACING_TYPE ? CC.FACING_TYPE : Class.bot.FACING_TYPE,
                    AI: Class.bot.AI
                }, false, true, false);
            }
            o.name = botName;
            o.refreshBodyAttributes();
            if (panelOwner) this.applyPanelBotTeam(o);
            o.invuln = false;
            o.on("define", () => {
                let CC = Class[o.defs[0]];
                if (CC && CC.HEALING_TANK) {
                    o.controllers = [];
                    o.define({ 
                        CONTROLLERS: ["healTeamMasters", "minion", ["wanderAroundMap", { replicatePlayerMovement: true, lookAtGoal: true }]],
                        FACING_TYPE: CC.FACING_TYPE ? CC.FACING_TYPE : Class.bot.FACING_TYPE,
                        AI: Class.bot.AI
                    }, false, true, false);
                }
                o.define({ FACING_TYPE: CC.FACING_TYPE ? CC.FACING_TYPE : Class.bot.FACING_TYPE, AI: Class.bot.AI }, false, true, false) // Just reoverride the facing type.
                if (panelOwner) this.applyPanelBotTeam(o);
                this.syncPanelBotFollow(o);
            })
        }, 3000 + Math.floor(Math.random() * 7000));
        o.on("dead", () => {
            const respawnTeam = o.botPanelTeam;
            panelOwner?.botPanelBots?.delete(o);
            if (panelOwner) this.panelBots.delete(o);
            if (panelOwner?.botPanelAutoFeed && Number.isInteger(respawnTeam)) {
                panelOwner.botPanelRespawnQueue = panelOwner.botPanelRespawnQueue || [];
                panelOwner.botPanelRespawnQueue.push(respawnTeam);
                this.schedulePanelBotRespawns(panelOwner);
            }
            setTimeout(() => {
                if (global.nextTagBotTeam) {
                    let loc = getSpawnableArea(global.nextTagBotTeam, global.gameManager);
                    this.spawnBots(loc, global.nextTagBotTeam);
                }
            }, 10)
            util.remove(this.bots, this.bots.indexOf(o));
        });
    };

    run() {
        this.active = true;
        let gameLoop = setInterval(() => {
            if (!this.active) return clearInterval(gameLoop);
            if (this.checkUsers()) {
                try {
                    this.gameloop();
                    syncedDelaysLoop();
                    if (Config.enable_food) this.foodloop();
                    global.gameManager.roomLoop();
                    global.gameManager.gamemodeManager.request("quickloop");
                } catch(e) {
                    global.gameManager.gameSpeedCheckHandler.onError(e);
                    this.stop();
                };
            }
        }, global.gameManager.room.cycleSpeed);

        let maintainloop = setInterval(() => {
            if (!this.active) return clearInterval(maintainloop);
            global.gameManager.gameSpeedCheckHandler.update();
            global.gameManager.gamemodeManager.request("loop");
            this.maintainloop();
        }, 1000);

        let otherloop = setInterval(() => {
            if (!this.active) return clearInterval(otherloop);
            this.quickMaintainLoop();
        }, 200);

        let healingLoop = setInterval(() => {
            if (!this.active) return clearInterval(healingLoop);
            this.regenHealthAndShield();
        }, Config.regenerate_tick);
    }

    stop() {
        this.active = false;
    }
}

module.exports = { gameHandler };
