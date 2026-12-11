module.exports = class HashGrid {
    static stride = 1 << 16;

    cells = new Map();
    cellPool = [];
    maxEntitySize = 0;
    constructor(cellSize) {
        this.cellSize = cellSize;
        this.output = new Set();
    }

    insert(entity, minX, minY, maxX, maxY) {
        this.maxEntitySize = Math.max(this.maxEntitySize, entity.size || 0);
        const endX = maxX >> this.cellSize;
        const endY = maxY >> this.cellSize;
        for (let x = minX >> this.cellSize; x <= endX; x++) {
            for (let y = minY >> this.cellSize; y <= endY; y++) {
                const key = x + y * HashGrid.stride;
                let cell = this.cells.get(key);
                if (cell === undefined) {
                    cell = this.cellPool.pop() || [];
                    this.cells.set(key, cell);
                }
                cell.push(entity);
            }
        }
    }

    query(minX, minY, maxX, maxY, includeBonded = false) {
        const cells = this.cells;
        const cellSize = this.cellSize;
        const stride = HashGrid.stride;

        this.output.clear();
        const endX = maxX >> cellSize;
        const endY = maxY >> cellSize;
        for (let x = minX >> cellSize; x <= endX; x++) {
            for (let y = minY >> cellSize; y <= endY; y++) {
                const key = x + y * stride;
                const cell = cells.get(key);
                if (cell !== undefined) {
                    for (const entity of cell) {
                        if (!includeBonded && entity.bond) continue;
                        if (entity.minX < maxX && entity.maxX > minX && entity.minY < maxY && entity.maxY > minY) {
                            this.output.add(entity);
                        }
                    }
                }
            }
        }
        return this.output;
    }

    clear() {
        for (const cell of this.cells.values()) {
            cell.length = 0;
            if (this.cellPool.length < 16384) this.cellPool.push(cell);
        }
        this.cells.clear();
        this.output.clear();
        this.maxEntitySize = 0;
    }
}