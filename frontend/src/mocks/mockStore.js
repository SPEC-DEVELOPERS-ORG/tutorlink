import initialStore from './data/store.json';

function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

let state = cloneData(initialStore);

export function getMockState() {
  return state;
}

export function getMockCollection(name, fallback = []) {
  if (!state.collections || !Object.prototype.hasOwnProperty.call(state.collections, name)) {
    return fallback;
  }
  return state.collections[name];
}

export function setMockCollection(name, value) {
  if (!state.collections) {
    state.collections = {};
  }
  state.collections[name] = value;
  return state.collections[name];
}

export function resetMockState() {
  state = cloneData(initialStore);
  return state;
}

export function simulateDelay(ms = 150) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}
