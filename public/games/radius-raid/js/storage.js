$.setupStorage = function () {
  const defaults = {
    mute: false,
    score: 0,
    level: 0,
    rounds: 0,
    kills: 0,
    bullets: 0,
    powerups: 0,
    time: 0,
  };

  const stored = $.saveStore.get("radiusraid");
  let saved = {};
  if (stored !== null) {
    try {
      saved = JSON.parse(stored) || {};
    } catch {
      // A malformed record should not prevent the game from starting.
    }
  }

  Object.keys(defaults).forEach(function (key) {
    const value = saved[key];
    if (key === "mute") {
      defaults.mute = value === true || value === 1;
    } else if (Number.isSafeInteger(value) && value >= 0) {
      defaults[key] = value;
    }
  });
  $.storage = defaults;
};

$.updateStorage = function () {
  $.saveStore.set("radiusraid", JSON.stringify($.storage));
  // The platform bridge owns save retries and user-facing errors.
  void $.saveStore.flush().catch(() => {});
};

$.clearStorage = function () {
  $.saveStore.remove("radiusraid");
  $.setupStorage();
  $.mute = $.storage.mute;
  Howler.mute($.mute);
  void $.saveStore.flush().catch(() => {});
};
