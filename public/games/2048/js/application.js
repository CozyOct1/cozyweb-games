async function startGame() {
  var loadStatus = document.querySelector("#game-load-status");
  if (!window.CozyGameSaves) {
    loadStatus.textContent = "暂时无法读取游戏存档，请刷新后重试。";
    return;
  }

  var store;
  try {
    store = await window.CozyGameSaves.open("2048");
  } catch (error) {
    // The bridge presents the sign-in or retry action.
    loadStatus.hidden = true;
    return;
  }

  var scores = document.querySelector("#game-scores");
  var main = document.querySelector("#game-main");
  new GameManager(4, KeyboardInputManager, HTMLActuator, new CloudStorageManager(store));
  scores.hidden = false;
  main.hidden = false;
  loadStatus.hidden = true;
}

startGame();
