let saveStore;

function saveProgress(key, value) {
  saveStore.set(key, value);
  // The platform bridge displays save failures and offers a retry.
  void saveStore.flush().catch(() => {});
}
