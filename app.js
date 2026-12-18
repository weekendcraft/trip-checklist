"use strict";

const storageKey = "tripchecklist-v1";
const byId = id => document.getElementById(id);
const lists = byId("lists");
const filterButtons = Array.from(document.querySelectorAll("[data-view]"));
const categorySelect = byId("item-category");
const temperatureFields = ["lowTemp", "highTemp"];
const weatherDateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const degrees = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
let weatherRequest;
let placeMatches = [];
let view = "todo";
let undoAction;

function defaults() {
  return {
    nights: 3, purpose: ["leisure"], gender: "m", activities: [],
    destination: "", arrivalDate: "", international: false, place: null, weather: null,
    lowTemp: null, highTemp: null,
    done: {}, qty: {}, custom: []
  };
}

function showStorageIssue() {
  byId("storage-note").textContent = "Storage is unavailable. Progress may be lost when you close this page.";
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Number.isInteger(saved.nights) && saved.nights >= 1 && saved.nights <= 30 &&
      Array.isArray(saved.purpose) && Array.isArray(saved.activities)) {
      const { homeCountry, destinationCountry, ...trip } = saved;
      return {
        ...defaults(),
        international: Boolean(homeCountry && destinationCountry && homeCountry !== destinationCountry),
        ...trip,
        done: saved.done || {},
        qty: saved.qty || {},
        custom: Array.isArray(saved.custom) ? saved.custom : []
      };
    }
  } catch {
    showStorageIssue();
  }
  return defaults();
}

let state = load();

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    showStorageIssue();
  }
}

function currentWeather() {
  const weather = state.weather;
  return weather && weather.placeId === state.place?.id && weather.arrivalDate === state.arrivalDate &&
    weather.nights === state.nights ? weather : null;
}

function temperaturesForTrip() {
  const weather = currentWeather();
  return [state.lowTemp ?? weather?.low, state.highTemp ?? weather?.high];
}

function getItems() {
  const temperatures = temperaturesForTrip().filter(Number.isFinite);
  const low = Math.min(...temperatures);
  const high = Math.max(...temperatures);
  const setup = {
    ...state, purpose: new Set(state.purpose), activities: new Set(state.activities),
    cool: low < 16, cold: low <= 8, freezing: low <= 0, hot: high >= 30
  };
  const suggested = LIB.filter(item => !item.when || item.when(setup));
  const custom = state.custom.filter(item =>
    Object.hasOwn(CATS, item.cat) &&
    (!item.purpose || item.purpose.every(value => setup.purpose.has(value))) &&
    (!item.activities || item.activities.every(value => setup.activities.has(value))) &&
    (!item.gender || item.gender === setup.gender));
  return [...suggested, ...custom].map(item => {
    const suggestedQty = typeof item.qty === "function" ? item.qty(setup) : item.qty;
    return { ...item, qty: state.qty[item.id] ?? suggestedQty ?? 1 };
  });
}

function updateSetup() {
  byId("nights-val").textContent = state.nights;
  byId("nights-minus").disabled = state.nights === 1;
  byId("nights-plus").disabled = state.nights === 30;

  const nights = state.nights + (state.nights === 1 ? " night" : " nights");
  const activityCount = state.activities.length;
  const destination = state.place?.name || state.destination.trim();
  const [low, high] = temperaturesForTrip();
  const reversedRange = Number.isFinite(low) && Number.isFinite(high) && low > high;
  byId("temperature-error").hidden = !reversedRange;
  for (const key of temperatureFields) byId(key).setAttribute("aria-invalid", reversedRange);
  byId("trip-summary").textContent = [destination, nights, ...state.purpose.map(key => LABELS[key]),
    ...(activityCount ? [activityCount + (activityCount === 1 ? " activity" : " activities")] : [])].filter(Boolean).join(" · ");

  updateWeatherDisplay();

  for (const key of ["purpose", "gender", "activities"]) {
    const selected = key === "gender" ? [state.gender] : state[key];
    for (const button of byId("chips-" + key).children) {
      button.setAttribute("aria-pressed", selected.includes(button.dataset.value));
    }
  }
}

function renderProgress(items) {
  const active = items.filter(item => item.qty > 0);
  const packed = active.filter(item => state.done[item.id]).length;
  const remaining = active.length - packed;
  byId("progress").max = active.length || 1;
  byId("progress").value = packed;
  byId("left-label").textContent = remaining ? remaining + " left to pack" : active.length ? "All packed!" : "No items to pack";
  byId("progress-label").textContent = packed + " of " + active.length + " packed";
  byId("todo-count").textContent = remaining;
  byId("packed-count").textContent = packed;
}

function updateCategories(items) {
  const categories = new Set(["never", "docs", "clothes", "toiletries", "tech", "meds", ...items.map(item => item.cat)]);
  const previous = categorySelect.value;
  categorySelect.replaceChildren(...CAT_ORDER.filter(key => categories.has(key)).map(key => new Option(CATS[key].title, key)));
  categorySelect.value = categories.has(previous) ? previous : "clothes";
}

function renderLists(restoreFocus = false) {
  const activeControl = document.activeElement;
  const focusedRow = activeControl?.closest(".item");
  const target = restoreFocus && focusedRow ? {
    id: focusedRow.dataset.id,
    action: activeControl.dataset.action,
    index: Array.from(lists.querySelectorAll(".item")).indexOf(focusedRow)
  } : null;
  const items = getItems();
  renderProgress(items);
  updateCategories(items);
  const filtered = items.filter(item => view === "all" ||
    (item.qty > 0 && Boolean(state.done[item.id]) === (view === "packed")));
  lists.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    const title = document.createElement("strong");
    const description = document.createElement("p");
    if (view === "packed") {
      title.textContent = "Your packed items will show here";
      description.textContent = "Tick an item in To pack once it’s in your bag.";
    } else if (items.some(item => item.qty > 0)) {
      title.textContent = "You’re all packed";
      description.textContent = "Every item on this list is checked off.";
    } else {
      title.textContent = "Your packing list is empty";
      description.textContent = "Add an item or adjust quantities in All items.";
    }
    empty.append(title, description);
    lists.append(empty);
  }
  for (const category of CAT_ORDER) {
    const rows = filtered.filter(item => item.cat === category);
    if (!rows.length) continue;
    const section = document.createElement("section");
    section.className = category === "never" ? "category critical" : "category";
    section.setAttribute("aria-labelledby", "category-" + category);
    const heading = document.createElement("div");
    heading.className = "category-heading";
    const title = document.createElement("h3");
    title.id = "category-" + category;
    title.textContent = CATS[category].title;
    const tally = document.createElement("span");
    const active = rows.filter(item => item.qty > 0);
    const remaining = active.filter(item => !state.done[item.id]).length;
    tally.textContent = view === "packed" ? active.length + " packed" : remaining + " left";
    heading.append(title, tally);
    const list = document.createElement("ul");
    list.append(...rows.map(itemRow));
    section.append(heading, list);
    lists.append(section);
  }
  if (target) {
    const rows = Array.from(lists.querySelectorAll(".item"));
    const match = rows.find(row => row.dataset.id === target.id);
    const control = match?.querySelector(`[data-action="${target.action}"]:not(:disabled)`)
      || (match || rows[Math.min(target.index, rows.length - 1)])?.querySelector(".item-check:not(:disabled)")
      || filterButtons.find(button => button.dataset.view === view);
    control?.focus({ preventScroll: true });
  }
}

function control(text, label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.dataset.action = action;
  return button;
}

function itemRow(item) {
  const row = document.createElement("li");
  row.className = "item";
  row.dataset.id = item.id;

  const label = document.createElement("label");
  label.className = "item-label";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "item-check";
  checkbox.dataset.action = "check";
  checkbox.checked = item.qty > 0 && Boolean(state.done[item.id]);
  checkbox.disabled = item.qty === 0;

  const name = document.createElement("span");
  name.className = "item-name";
  name.textContent = item.name;
  label.append(checkbox, name);
  checkbox.addEventListener("change", () => {
    const packed = checkbox.checked;
    setPacked(item.id, packed);
    notify(item.name + (packed ? " packed" : " moved to To pack"), () => setPacked(item.id, !packed));
    renderLists(true);
  });
  row.append(label);

  if (view !== "packed") {
    const stepper = document.createElement("div");
    stepper.className = "stepper item-qty";
    const minus = control("−", "Decrease quantity for " + item.name, "minus");
    const plus = control("+", "Increase quantity for " + item.name, "plus");
    const quantity = document.createElement("output");
    quantity.textContent = item.qty;
    quantity.setAttribute("aria-label", "Quantity for " + item.name);
    minus.disabled = item.qty === 0;
    plus.disabled = item.qty >= 999;
    minus.addEventListener("click", () => setQuantity(item, -1));
    plus.addEventListener("click", () => setQuantity(item, 1));
    stepper.append(minus, quantity, plus);
    row.append(stepper);
    if (view === "all" && item.custom) {
      const remove = control("×", "Remove " + item.name, "remove");
      remove.className = "remove";
      remove.addEventListener("click", () => removeItem(item));
      row.append(remove);
    }
  } else {
    const quantity = document.createElement("span");
    quantity.className = "quantity-badge";
    quantity.textContent = "×" + item.qty;
    label.append(quantity);
  }
  return row;
}

function setPacked(id, packed) {
  if (packed) state.done[id] = true;
  else delete state.done[id];
  save();
}

function setQuantity(item, change) {
  const qty = item.qty + change;
  const previousQty = state.qty[item.id];
  state.qty[item.id] = qty;
  if (qty === 0 || change > 0) delete state.done[item.id];
  if (qty === 0) {
    if (view === "todo") {
      notify(item.name + " set to 0", () => {
        if (previousQty === undefined) delete state.qty[item.id];
        else state.qty[item.id] = previousQty;
        save();
      });
    }
  }
  save();
  renderLists(true);
}

function removeItem(item) {
  const original = state.custom.find(entry => entry.id === item.id);
  const wasPacked = Boolean(state.done[item.id]);
  const override = state.qty[item.id];
  state.custom = state.custom.filter(entry => entry.id !== item.id);
  delete state.done[item.id];
  delete state.qty[item.id];
  save();
  renderLists(true);
  notify(item.name + " removed", () => {
    state.custom.push(original);
    if (override !== undefined) state.qty[item.id] = override;
    setPacked(item.id, wasPacked);
  });
}

function notify(message, undo) {
  undoAction = undo;
  byId("toast").hidden = false;
  byId("undo").hidden = !undo;
  byId("toast-message").textContent = message;
}

function dismissNotification() {
  const focusWasInToast = byId("toast").contains(document.activeElement);
  undoAction = null;
  byId("toast").hidden = true;
  if (focusWasInToast) filterButtons.find(button => button.dataset.view === view)?.focus({ preventScroll: true });
}

function showView(next, keepHeaderVisible = false) {
  view = next;
  for (const button of filterButtons) button.setAttribute("aria-pressed", button.dataset.view === view);
  if (keepHeaderVisible && lists.getBoundingClientRect().top < 0) {
    byId("packing-title").closest(".packing").scrollIntoView({ block: "start" });
  }
  renderLists();
}

function showForm(open) {
  byId("add-form").hidden = !open;
  byId("add-toggle").setAttribute("aria-expanded", open);
  if (open) byId("item-name").focus();
  else byId("add-toggle").focus({ preventScroll: true });
}

function changeSetup(change) {
  const previousQuantities = new Map(getItems().map(item => [item.id, item.qty]));
  change();
  for (const item of getItems()) {
    const previousQty = previousQuantities.get(item.id);
    if (previousQty !== undefined && item.qty > previousQty) delete state.done[item.id];
  }
  save();
  updateSetup();
  renderLists();
}

function updateWeatherDisplay() {
  const weather = currentWeather();
  byId("weather-result").hidden = !weather;
  byId("clear-temperatures").hidden = !(weather && (state.lowTemp !== null || state.highTemp !== null));
  byId("lowTemp").placeholder = weather ? String(weather.low) : "e.g. 5";
  byId("highTemp").placeholder = weather ? String(weather.high) : "e.g. 15";
  if (!weather) return;

  const start = new Date(state.arrivalDate + "T00:00:00Z");
  const end = new Date(addWeatherDays(state.arrivalDate, state.nights) + "T00:00:00Z");
  const dates = weatherDateFormat.formatRange(start, end);
  const updated = weatherDateFormat.format(new Date(weather.updatedAt));
  const place = state.place.label;
  byId("weather-kind").textContent = weather.kind === "forecast" ? "Forecast" : "Seasonal estimate";
  byId("weather-range").textContent = degrees.format(weather.low) + "–" + degrees.format(weather.high) + " °C";
  byId("weather-detail").textContent = weather.kind === "forecast"
    ? place + " · " + dates + " · Updated " + updated
    : place + " · " + dates + " · Based on " + weather.seasons + " past seasons";
}

function populateTripFields() {
  for (const key of ["destination", "arrivalDate", ...temperatureFields]) byId(key).value = state[key] ?? "";
  byId("international").checked = state.international;
}

function weatherMessage(message, error = false) {
  const status = byId("weather-message");
  status.hidden = !message;
  status.textContent = message;
  status.classList.toggle("input-error", error);
}

function setWeatherPending(pending) {
  const button = byId("get-weather");
  button.setAttribute("aria-disabled", pending);
  button.textContent = pending ? "Getting weather…" : "Get weather";
}

function cancelWeatherLookup() {
  weatherRequest?.abort();
  weatherRequest = null;
  setWeatherPending(false);
  weatherMessage("");
}

function showPlaceMatches(matches) {
  placeMatches = matches;
  byId("place-matches").hidden = !matches.length;
  const choice = byId("place-choice");
  choice.replaceChildren(
    new Option("Select a location", ""),
    ...matches.map(place => new Option(place.label, String(place.id)))
  );
}

function choosePlace(place) {
  changeSetup(() => {
    state.place = place;
    state.destination = place.label;
  });
  byId("destination").value = place.label;
  showPlaceMatches([]);
}

async function loadWeather() {
  if (weatherRequest) return;
  const form = byId("weather-form");
  if (!form.reportValidity()) return;
  if (state.destination.trim().length < 2) {
    weatherMessage("Enter at least two characters of the city or resort name.", true);
    byId("destination").focus();
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.arrivalDate)) {
    weatherMessage("Enter an arrival date for your trip.", true);
    byId("arrivalDate").focus();
    return;
  }
  if (!navigator.onLine) {
    weatherMessage("Connect to the internet to get weather. You can still enter temperatures below.", true);
    return;
  }

  showPlaceMatches([]);
  const request = new AbortController();
  weatherRequest = request;
  setWeatherPending(true);
  weatherMessage(state.place ? "Looking up temperatures for your trip…" : "Finding your destination…");
  try {
    if (!state.place) {
      const matches = await findPlaces(state.destination.trim(), request.signal);
      if (request.signal.aborted) return;
      if (!matches.length) {
        weatherMessage("No matching place found. Try the nearest town or add the country name.", true);
        return;
      }
      if (matches.length > 1) {
        showPlaceMatches(matches);
        weatherMessage("Choose a matching place to get its weather.");
        byId("place-choice").focus();
        return;
      }
      choosePlace(matches[0]);
      weatherMessage("Looking up temperatures for your trip…");
    }

    const { place, arrivalDate, nights } = state;
    const weather = await getTripWeather(place, arrivalDate, nights, request.signal);
    if (request.signal.aborted) return;
    changeSetup(() => {
      state.weather = { ...weather, placeId: place.id, arrivalDate, nights, updatedAt: Date.now() };
    });
    weatherMessage(weather.kind === "forecast" ? "Forecast saved for offline use." : "Seasonal estimate saved for offline use.");
  } catch {
    if (!request.signal.aborted) {
      weatherMessage(currentWeather()
        ? "Couldn’t refresh the weather. Your saved estimate is still available."
        : "Weather is unavailable right now. You can enter temperatures below and try again later.", true);
    }
  } finally {
    if (weatherRequest === request) {
      weatherRequest = null;
      setWeatherPending(false);
    }
  }
}

byId("weather-form").addEventListener("submit", event => {
  event.preventDefault();
  loadWeather();
});

byId("destination").addEventListener("input", event => {
  cancelWeatherLookup();
  showPlaceMatches([]);
  changeSetup(() => {
    state.destination = event.target.value;
    if (state.place?.label !== state.destination) state.place = null;
  });
});

byId("arrivalDate").addEventListener("input", event => {
  cancelWeatherLookup();
  changeSetup(() => { state.arrivalDate = event.target.value; });
});

byId("place-choice").addEventListener("change", event => {
  const place = placeMatches.find(entry => String(entry.id) === event.target.value);
  if (!place) return;
  choosePlace(place);
  byId("get-weather").focus();
  loadWeather();
});

byId("international").addEventListener("change", event => changeSetup(() => {
  state.international = event.target.checked;
}));

byId("clear-temperatures").addEventListener("click", () => {
  changeSetup(() => {
    state.lowTemp = null;
    state.highTemp = null;
  });
  for (const key of temperatureFields) byId(key).value = "";
  byId("lowTemp").focus();
});

for (const key of temperatureFields) {
  const input = byId(key);
  input.addEventListener("change", () => {
    if (input.validity.badInput) return;
    changeSetup(() => { state[key] = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null; });
  });
}

for (const [key, values] of Object.entries({ purpose: PURPOSE, gender: GENDER, activities: ACTIVITIES })) {
  for (const value of values) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = LABELS[value];
    button.dataset.value = value;
    button.addEventListener("click", () => changeSetup(() => {
      if (key === "gender") state.gender = value;
      else state[key] = state[key].includes(value) ? state[key].filter(entry => entry !== value) : [...state[key], value];
      if (typeof umami !== "undefined") umami.track("toggle-section", { section: value });
    }));
    byId("chips-" + key).append(button);
  }
}

function changeNights(delta) {
  cancelWeatherLookup();
  changeSetup(() => { state.nights += delta; });
}

byId("nights-minus").addEventListener("click", () => changeNights(-1));
byId("nights-plus").addEventListener("click", () => changeNights(1));
filterButtons.forEach(button => button.addEventListener("click", () => showView(button.dataset.view, true)));
byId("add-toggle").addEventListener("click", () => showForm(byId("add-form").hidden));
byId("add-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = byId("item-name");
  const name = input.value.trim();
  if (!name) {
    input.focus();
    return;
  }
  state.custom.push({ id: "c-" + crypto.randomUUID(), name, cat: categorySelect.value, custom: true });
  save();
  input.value = "";
  showForm(false);
  if (view === "packed") showView("todo");
  else renderLists();
  if (typeof umami !== "undefined") umami.track("item-add", {});
  notify(name + " added");
});
byId("undo").addEventListener("click", () => {
  undoAction?.();
  dismissNotification();
  renderLists();
});
byId("dismiss").addEventListener("click", dismissNotification);
byId("reset").addEventListener("click", () => {
  if (!confirm("Start a new trip? Your packing list and quantities will carry over. Packed checkmarks, destination, date and weather will reset.")) return;
  cancelWeatherLookup();
  showPlaceMatches([]);
  const { nights, purpose, gender, activities, international, custom, qty } = state;
  state = { ...defaults(), nights, purpose, gender, activities, international, custom, qty };
  save();
  if (typeof umami !== "undefined") umami.track("trip-reset");
  dismissNotification();
  byId("item-name").value = "";
  showForm(false);
  populateTripFields();
  updateSetup();
  showView("todo");
  byId("setup").open = true;
  byId("setup").querySelector("summary").focus();
  byId("setup").scrollIntoView({ block: "nearest" });
});

byId("setup").open = matchMedia("(min-width: 830px)").matches;
populateTripFields();
updateSetup();
renderLists();

if ("serviceWorker" in navigator) {
  const status = byId("offline");
  const updateOfflineStatus = () => {
    status.hidden = !navigator.serviceWorker.controller && navigator.onLine;
    status.textContent = navigator.onLine ? "Offline ready" : "Offline";
  };
  navigator.serviceWorker.addEventListener("controllerchange", updateOfflineStatus);
  window.addEventListener("online", updateOfflineStatus);
  window.addEventListener("offline", updateOfflineStatus);
  updateOfflineStatus();
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
