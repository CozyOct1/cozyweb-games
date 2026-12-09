function KeyboardInputManager() {
  this.events = {};
  this.listen();
}

KeyboardInputManager.prototype.on = function (event, callback) {
  if (!this.events[event]) {
    this.events[event] = [];
  }
  this.events[event].push(callback);
};

KeyboardInputManager.prototype.emit = function (event, data) {
  var callbacks = this.events[event];
  if (callbacks) {
    callbacks.forEach(function (callback) {
      callback(data);
    });
  }
};

KeyboardInputManager.prototype.listen = function () {
  var self = this;
  var keys = {
    arrowup: 0, w: 0, k: 0,
    arrowright: 1, d: 1, l: 1,
    arrowdown: 2, s: 2, j: 2,
    arrowleft: 3, a: 3, h: 3
  };

  document.addEventListener("keydown", function (event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.isComposing || event.target.closest?.("input, textarea, select, [contenteditable]")) return;

    var key = event.key.toLowerCase();
    if (Object.hasOwn(keys, key)) {
      event.preventDefault();
      self.emit("move", keys[key]);
    } else if (key === "r" && !event.repeat) {
      event.preventDefault();
      self.emit("restart");
    }
  });

  this.bindButtonPress(".retry-button", "restart");
  this.bindButtonPress(".restart-button", "restart");
  this.bindButtonPress(".keep-playing-button", "keepPlaying");

  document.querySelectorAll("[data-direction]").forEach(function (button) {
    button.addEventListener("click", function () {
      self.emit("move", Number(button.dataset.direction));
    });
  });

  var swipe;
  var gameContainer = document.querySelector(".game-container");

  gameContainer.addEventListener("pointerdown", function (event) {
    if (event.pointerType !== "touch" || event.target.closest(".game-message")) return;
    if (!event.isPrimary) {
      swipe = null;
      return;
    }
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    gameContainer.setPointerCapture(event.pointerId);
  });

  gameContainer.addEventListener("pointercancel", function () {
    swipe = null;
  });

  gameContainer.addEventListener("pointerup", function (event) {
    if (!swipe || swipe.id !== event.pointerId) return;
    var dx = event.clientX - swipe.x;
    var dy = event.clientY - swipe.y;
    swipe = null;

    var absDx = Math.abs(dx);
    var absDy = Math.abs(dy);
    if (Math.max(absDx, absDy) > 10) {
      self.emit("move", absDx > absDy ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    }
  });
};

KeyboardInputManager.prototype.bindButtonPress = function (selector, event) {
  var self = this;
  document.querySelector(selector).addEventListener("click", function () {
    self.emit(event);
  });
};
