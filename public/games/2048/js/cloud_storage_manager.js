function CloudStorageManager(store) {
  this.store = store;
}

CloudStorageManager.prototype.getBestScore = function () {
  var score = Number(this.store.get("bestScore"));
  return Number.isSafeInteger(score) && score >= 0 ? score : 0;
};

CloudStorageManager.prototype.setBestScore = function (score) {
  this.store.set("bestScore", String(score));
};

CloudStorageManager.prototype.getGameState = function () {
  var raw = this.store.get("gameState");
  if (!raw) return null;

  var state;
  try {
    state = JSON.parse(raw);
  } catch (error) {
    return null;
  }

  var grid = state && state.grid;
  if (!grid || grid.size !== 4 || !Array.isArray(grid.cells) ||
      grid.cells.length !== 4 || !Number.isSafeInteger(state.score) || state.score < 0 ||
      typeof state.over !== "boolean" || typeof state.won !== "boolean" ||
      typeof state.keepPlaying !== "boolean") return null;

  var validGrid = grid.cells.every(function (column, x) {
    return Array.isArray(column) && column.length === 4 &&
      column.every(function (tile, y) {
        return tile === null ||
          (tile.position && tile.position.x === x && tile.position.y === y &&
           Number.isSafeInteger(tile.value) && tile.value >= 2 &&
           Number.isInteger(Math.log2(tile.value)));
      });
  });

  return validGrid ? state : null;
};

CloudStorageManager.prototype.setGameState = function (state) {
  this.store.set("gameState", JSON.stringify(state));
};
