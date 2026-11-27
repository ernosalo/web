// ==========================================================================
// Strategy Storage Management (window.storage with localStorage fallback)
// ==========================================================================

export async function getStorageItem(key) {
  if (typeof window !== "undefined" && window.storage && typeof window.storage.get === "function") {
    try {
      const res = await window.storage.get(key, false);
      return res && res.value !== undefined ? res.value : null;
    } catch (e) {
      // Fall through to localStorage
    }
  }
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

export async function setStorageItem(key, value) {
  if (typeof window !== "undefined" && window.storage && typeof window.storage.set === "function") {
    try {
      await window.storage.set(key, value, false);
      return true;
    } catch (e) {
      // Fall through to localStorage
    }
  }
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    return false;
  }
}

export async function deleteStorageItem(key) {
  if (typeof window !== "undefined" && window.storage && typeof window.storage.delete === "function") {
    try {
      await window.storage.delete(key, false);
      return true;
    } catch (e) {
      // Fall through to localStorage
    }
  }
  try {
    localStorage.removeItem(key);
    return true;
  } catch (e) {
    return false;
  }
}

export async function getSavedStrategyIndex() {
  const raw = await getStorageItem("roulette-index");
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

export async function saveStrategyToIndex(name, wheelType, recordedSpins) {
  const id = `s${Date.now()}`;
  const payload = { id, name, wheelType, recordedSpins, savedAt: Date.now() };
  await setStorageItem(`roulette-strategy-${id}`, JSON.stringify(payload));
  const idx = await getSavedStrategyIndex();
  idx.push({ id, name, savedAt: payload.savedAt });
  await setStorageItem("roulette-index", JSON.stringify(idx));
  return id;
}

export async function loadStrategyFromStorage(id) {
  const raw = await getStorageItem(`roulette-strategy-${id}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export async function deleteStrategyFromStorage(id) {
  await deleteStorageItem(`roulette-strategy-${id}`);
  const idx = await getSavedStrategyIndex();
  const updated = idx.filter(item => item.id !== id);
  await setStorageItem("roulette-index", JSON.stringify(updated));
}

// ---------- Testing Profiles Storage ----------
export async function getSavedTestingProfiles() {
  const raw = await getStorageItem("roulette-testing-profiles");
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

export async function saveTestingProfile(profile) {
  const profiles = await getSavedTestingProfiles();
  const id = profile.id || `prof-${Date.now()}`;
  const record = {
    ...profile,
    id,
    savedAt: profile.savedAt || Date.now()
  };

  const existingIdx = profiles.findIndex(p => p.id === id);
  if (existingIdx >= 0) {
    profiles[existingIdx] = record;
  } else {
    profiles.push(record);
  }

  await setStorageItem("roulette-testing-profiles", JSON.stringify(profiles));
  return record;
}

export async function deleteTestingProfile(id) {
  const profiles = await getSavedTestingProfiles();
  const updated = profiles.filter(p => p.id !== id);
  await setStorageItem("roulette-testing-profiles", JSON.stringify(updated));
  return updated;
}
