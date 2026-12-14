(() => {
  "use strict";

  const data = window.NOVARIS_WEB;
  const $ = (selector, root = document) => root.querySelector(selector);

  if (!data) return;

  const STORAGE_KEY = "novaris.admin.web.deletedUsers";
  const PLAN_COLORS = {
    Gratis: "#9AA2B8",
    "Nova mensual": "#2EE6B8",
    "Nova anual": "#A45CFF",
    Aula: "#FFB84D",
  };
  const SECTION_COLORS = {
    misiones: "#2EE6B8",
    base: "#A45CFF",
    tienda: "#FFB84D",
    ranking: "#6C8CFF",
  };
  const MOVEMENT_COLORS = {
    mision: "#2EE6B8",
    registro: "#A45CFF",
    compra: "#FFB84D",
    sesion: "#6C8CFF",
  };
  const SECTIONS = [
    ["misiones", "Misiones"],
    ["base", "Base 3D"],
    ["tienda", "Tienda"],
    ["ranking", "Ranking"],
  ];

  const state = { query: "", plan: "todos" };
  const deleted = new Set(readDeleted());

  const fmtNumber = new Intl.NumberFormat("es-ES");
  const fmtDate = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" });
  const fmtWeekday = new Intl.DateTimeFormat("es-ES", { weekday: "short" });

  function readDeleted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistDeleted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...deleted]));
    } catch {
      // El panel sigue funcionando sin persistencia.
    }
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (char) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function rgba(hex, alpha) {
    const value = hex.replace("#", "");
    const red = parseInt(value.slice(0, 2), 16);
    const green = parseInt(value.slice(2, 4), 16);
    const blue = parseInt(value.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  function fmtDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    if (hours > 0) return `${hours} h ${minutes} min`;
    return `${minutes} min`;
  }

  function fmtAverage(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = Math.round(seconds % 60);
    return `${minutes} min ${rest.toString().padStart(2, "0")} s`;
  }

  function timeAgo(iso) {
    const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return "ahora";
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    const days = Math.round(hours / 24);
    if (days < 30) return `hace ${days} d`;
    return fmtDate.format(new Date(iso));
  }

  function initials(name) {
    return name
      .split(" ")
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }

  function visibleUsers() {
    return data.users.filter((user) => !deleted.has(user.id));
  }

  function stats() {
    const users = visibleUsers();
    const now = Date.now();
    const activeToday = users.filter((user) => now - new Date(user.lastSeenAt).getTime() <= 86400000).length;
    const retained = users.filter((user) => now - new Date(user.lastSeenAt).getTime() <= 7 * 86400000).length;
    const sessionsToday = users.reduce((sum, user) => sum + user.sessionsToday, 0);
    const totalSeconds = users.reduce((sum, user) => sum + user.totalSeconds, 0);
    const totalSessions = users.reduce((sum, user) => sum + user.sessions, 0);
    return {
      users,
      total: users.length,
      activeToday,
      sessionsToday,
      averageSession: totalSessions === 0 ? 0 : Math.round(totalSeconds / totalSessions),
      retention: users.length === 0 ? 0 : Math.round((retained / users.length) * 100),
      totalSeconds,
    };
  }

  function kpiCard({ label, value, meta, icon, color }) {
    return `<article class="kpi" style="--accent:${color}">
      <div class="kpi-top">
        <span class="kpi-label">${esc(label)}</span>
        <span class="kpi-icon"><svg class="icon"><use href="#${icon}"/></svg></span>
      </div>
      <p class="kpi-value">${value}</p>
      <p class="kpi-meta">${esc(meta)}</p>
    </article>`;
  }

  function renderKpis() {
    const summary = stats();
    $("#web-kpis").innerHTML = [
      kpiCard({
        label: "Usuarios",
        value: fmtNumber.format(summary.total),
        meta: `${summary.activeToday} activos hoy`,
        icon: "i-users",
        color: "#A45CFF",
      }),
      kpiCard({
        label: "Activos hoy",
        value: fmtNumber.format(summary.activeToday),
        meta: `${summary.retention}% retención a 7 días`,
        icon: "i-activity",
        color: "#2EE6B8",
      }),
      kpiCard({
        label: "Tiempo medio",
        value: `${Math.round(summary.averageSession / 60)} min`,
        meta: "por sesión",
        icon: "i-clock",
        color: "#FFB84D",
      }),
      kpiCard({
        label: "Sesiones hoy",
        value: fmtNumber.format(summary.sessionsToday),
        meta: "abiertas en la web",
        icon: "i-globe",
        color: "#6C8CFF",
      }),
    ].join("");
  }

  function shortDate(iso) {
    const date = new Date(`${iso}T00:00:00`);
    return `${date.getDate()} ${new Intl.DateTimeFormat("es-ES", { month: "short" }).format(date).replace(".", "")}`;
  }

  function smoothPath(points) {
    return points.reduce((path, point, index) => {
      if (index === 0) return `M${point.x.toFixed(1)},${point.y.toFixed(1)}`;
      const previous = points[index - 1];
      const middle = (previous.x + point.x) / 2;
      return `${path} C${middle.toFixed(1)},${previous.y.toFixed(1)} ${middle.toFixed(1)},${point.y.toFixed(
        1
      )} ${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    }, "");
  }

  function renderActivity() {
    const series = data.series;
    const container = $("#web-activity");
    const measured = Math.round(container.clientWidth);
    const width = measured > 40 ? measured : 720;
    const height = 238;
    const pad = { top: 14, right: 10, bottom: 26, left: 34 };
    const plotWidth = width - pad.left - pad.right;
    const innerHeight = height - pad.top - pad.bottom;
    const max = Math.max(...series.map((day) => day.active), 1);
    const yMax = Math.ceil((max * 1.15) / 5) * 5;
    const summary = stats();
    const labelStep = width < 480 ? 4 : 3;

    const points = series.map((day, index) => ({
      x: pad.left + (index * plotWidth) / (series.length - 1),
      y: pad.top + innerHeight - (day.active / yMax) * innerHeight,
      day,
    }));

    const line = smoothPath(points);
    const area = `${line} L${points[points.length - 1].x.toFixed(1)},${(pad.top + innerHeight).toFixed(
      1
    )} L${points[0].x.toFixed(1)},${(pad.top + innerHeight).toFixed(1)} Z`;
    const lastIndex = series.length - 1;
    const lastStepIndex = Math.floor(lastIndex / labelStep) * labelStep;
    const includeLast =
      lastIndex === lastStepIndex || points[lastIndex].x - points[lastStepIndex].x >= 44;

    const grid = [0, 1, 2, 3, 4, 5]
      .map((step) => {
        const value = (yMax / 5) * step;
        const y = pad.top + innerHeight - (value / yMax) * innerHeight;
        return `<line class="grid-line" x1="${pad.left}" y1="${y.toFixed(1)}" x2="${
          width - pad.right
        }" y2="${y.toFixed(1)}"/>
          <text class="axis-text" x="${pad.left - 7}" y="${(y + 3).toFixed(1)}" text-anchor="end">${fmtNumber.format(
          Math.round(value)
        )}</text>`;
      })
      .join("");

    const labels = series
      .map((day, index) => {
        if (index % labelStep !== 0 && !(index === lastIndex && includeLast)) return "";
        return `<text class="axis-text" x="${points[index].x.toFixed(1)}" y="${
          height - 7
        }" text-anchor="middle">${shortDate(day.date)}</text>`;
      })
      .join("");

    const dots = points
      .map(
        (point) =>
          `<circle class="point" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="2.6"><title>${shortDate(
            point.day.date
          )}: ${point.day.active} usuarios activos · ${point.day.sessions} sesiones · ${fmtAverage(
            point.day.avgSeconds
          )} de media</title></circle>`
      )
      .join("");

    const average = Math.round(series.reduce((sum, day) => sum + day.active, 0) / series.length);

    $("#web-activity").innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Usuarios activos en los últimos 14 días">
      <defs>
        <linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2EE6B8" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#2EE6B8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      ${labels}
      <path class="area" d="${area}"/>
      <path class="line" d="${line}"/>
      ${dots}
    </svg>`;

    $("#web-activity-meta").innerHTML = `
      <span><i></i>Usuarios activos</span>
      <span>Máximo ${max}</span>
      <span>Media ${average}</span>
      <span>${fmtNumber.format(summary.sessionsToday)} sesiones hoy</span>`;
  }

  function renderMovements() {
    const visible = new Set(visibleUsers().map((user) => user.id));
    const movements = data.movements.filter((movement) => visible.has(movement.userId)).slice(0, 6);
    $("#web-movements").innerHTML = movements.length
      ? movements
          .map((movement) => {
            const color = MOVEMENT_COLORS[movement.type] ?? "#9AA2B8";
            return `<li class="movement" style="--accent:${color}">
              <span class="movement-dot"></span>
              <div>
                <p><strong>${esc(movement.userName)}</strong> ${esc(movement.text)}</p>
                <time datetime="${movement.at}">${timeAgo(movement.at)}</time>
              </div>
            </li>`;
          })
          .join("")
      : '<li class="kempty">Sin movimientos recientes.</li>';
  }

  function renderSections() {
    const users = visibleUsers();
    const totals = { misiones: 0, base: 0, tienda: 0, ranking: 0 };
    for (const user of users) {
      for (const key of Object.keys(totals)) totals[key] += user.sections[key];
    }
    const max = Math.max(...Object.values(totals), 1);
    const total = Object.values(totals).reduce((sum, value) => sum + value, 0);
    $("#web-time-total").textContent = fmtDuration(total);

    $("#web-sections").innerHTML = SECTIONS.map(([key, label]) => {
      const value = totals[key];
      return `<div class="usage-row" style="--accent:${SECTION_COLORS[key]}">
        <span class="usage-label">${label}</span>
        <div class="usage-track"><span style="width:${((value / max) * 100).toFixed(1)}%"></span></div>
        <span class="usage-value">${fmtDuration(value)}</span>
      </div>`;
    }).join("");
  }

  function renderSessions() {
    const days = data.series.slice(-7);
    const max = Math.max(...days.map((day) => day.avgSeconds), 1);
    $("#web-sessions").innerHTML = days
      .map((day) => {
        const date = new Date(`${day.date}T00:00:00`);
        const weekday = fmtWeekday.format(date).replace(".", "");
        const height = Math.max(8, (day.avgSeconds / max) * 100);
        return `<div class="session-col" title="${shortDate(day.date)}: ${fmtAverage(day.avgSeconds)} de media">
          <span class="session-value">${Math.round(day.avgSeconds / 60)}′</span>
          <div class="session-track"><span style="height:${height.toFixed(1)}%"></span></div>
          <span class="session-day">${weekday}</span>
        </div>`;
      })
      .join("");
  }

  function filteredUsers() {
    const query = state.query.trim().toLowerCase();
    return visibleUsers()
      .filter((user) => {
        if (state.plan !== "todos" && user.plan !== state.plan) return false;
        if (!query) return true;
        return `${user.name} ${user.email}`.toLowerCase().includes(query);
      })
      .sort((a, b) => new Date(b.lastSeenAt) - new Date(a.lastSeenAt));
  }

  function renderUsers() {
    const users = filteredUsers();
    const total = visibleUsers().length;

    if (users.length === 0) {
      $("#web-user-body").innerHTML =
        '<tr><td colspan="7" class="empty">No hay usuarios con estos filtros.</td></tr>';
    } else {
      $("#web-user-body").innerHTML = users
        .map((user) => {
          const color = PLAN_COLORS[user.plan] ?? "#9AA2B8";
          return `<tr>
            <td>
              <div class="user-cell">
                <span class="avatar" style="--accent:${color}">${esc(initials(user.name))}</span>
                <div class="user-copy">
                  <span class="user-name">${esc(user.name)}</span>
                  <span class="user-email">${esc(user.email)}</span>
                </div>
              </div>
            </td>
            <td><span class="plan" style="--accent:${color};color:${color};background:${rgba(
            color,
            0.1
          )};border-color:${rgba(color, 0.26)}">${esc(user.plan)}</span></td>
            <td class="muted-cell">${fmtDate.format(new Date(user.joinedAt))}</td>
            <td class="muted-cell" title="${new Date(user.lastSeenAt).toLocaleString("es-ES")}">${timeAgo(
            user.lastSeenAt
          )}</td>
            <td class="time-cell">${fmtDuration(user.totalSeconds)}</td>
            <td class="time-cell">${user.sessions}</td>
            <td>
              <button type="button" class="delete-btn" data-delete="${user.id}" aria-label="Eliminar a ${esc(
            user.name
          )}" title="Eliminar usuario">
                <svg class="icon"><use href="#i-trash"/></svg>
              </button>
            </td>
          </tr>`;
        })
        .join("");
    }

    $("#web-user-count").textContent = `${total} ${total === 1 ? "cuenta" : "cuentas"}`;
    $("#web-user-footer").textContent = `${users.length} de ${total} usuarios`;
  }

  let pendingDelete = null;

  function openDeleteDialog(id) {
    const user = data.users.find((entry) => entry.id === id);
    if (!user) return;
    pendingDelete = id;
    $("#delete-copy").innerHTML = `Se eliminará a <strong>${esc(
      user.name
    )}</strong> y sus ${fmtDuration(user.totalSeconds)} de uso del panel.`;
    $("#delete-dialog").showModal();
  }

  function deleteUser(id) {
    const user = data.users.find((entry) => entry.id === id);
    if (!user) return;
    deleted.add(id);
    persistDeleted();
    pendingDelete = null;
    renderAll();
    toast(`Usuario eliminado: ${user.name}.`);
  }

  let toastTimer = null;

  function toast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => element.classList.remove("is-visible"), 3200);
  }

  function renderAll() {
    renderKpis();
    renderActivity();
    renderMovements();
    renderSections();
    renderSessions();
    renderUsers();
  }

  $("#web-user-search").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderUsers();
  });

  $("#web-plan-filter").addEventListener("change", (event) => {
    state.plan = event.target.value;
    renderUsers();
  });

  $("#web-user-body").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete]");
    if (button) openDeleteDialog(button.dataset.delete);
  });

  $("#confirm-delete").addEventListener("click", () => {
    if (pendingDelete) deleteUser(pendingDelete);
    $("#delete-dialog").close();
  });

  $("#cancel-delete").addEventListener("click", () => {
    pendingDelete = null;
    $("#delete-dialog").close();
  });

  $("#delete-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) {
      pendingDelete = null;
      $("#delete-dialog").close();
    }
  });

  $("#web-reset").addEventListener("click", () => {
    deleted.clear();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin almacenamiento, la lista ya está restaurada en memoria.
    }
    renderAll();
    toast("Datos de ejemplo restaurados.");
  });

  let chartWidth = 0;
  if ("ResizeObserver" in window) {
    new ResizeObserver((entries) => {
      const width = Math.round(entries[0].contentRect.width);
      if (width > 40 && Math.abs(width - chartWidth) > 4) {
        chartWidth = width;
        renderActivity();
      }
    }).observe($("#web-activity"));
  }

  renderAll();
})();
