(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);

  const API = "/api/novaris";
  const LOGIN_PATH = "/login?next=/novaris";
  const PLAN_COLORS = {
    free: "#9AA2B8",
    guest: "#6C8CFF",
    aula: "#FFB84D",
  };
  const SECTION_COLORS = ["#2EE6B8", "#A45CFF", "#FFB84D", "#6C8CFF"];
  const MOVEMENT_COLORS = {
    registro: "#A45CFF",
    partida: "#2EE6B8",
    compra: "#FFB84D",
    admin: "#6C8CFF",
  };

  const state = {
    query: "",
    plan: "todos",
    summary: null,
    users: [],
    currentUser: null,
    pendingDelete: null,
    loading: false,
  };

  const fmtNumber = new Intl.NumberFormat("es-ES");
  const fmtDate = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" });
  const fmtWeekday = new Intl.DateTimeFormat("es-ES", { weekday: "short" });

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
    const total = Number(seconds) || 0;
    const hours = Math.floor(total / 3600);
    const minutes = Math.round((total % 3600) / 60);
    if (hours > 0) return `${hours} h ${minutes} min`;
    return `${minutes} min`;
  }

  function plural(count, singular, many) {
    return `${fmtNumber.format(Number(count) || 0)} ${Number(count) === 1 ? singular : many}`;
  }

  function fmtAverage(seconds) {
    const total = Number(seconds) || 0;
    const minutes = Math.floor(total / 60);
    const rest = Math.round(total % 60);
    return `${minutes} min ${rest.toString().padStart(2, "0")} s`;
  }

  function timeAgo(iso) {
    if (!iso) return "Nunca";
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
    return String(name || "?")
      .split(" ")
      .slice(0, 2)
      .map((part) => part[0] ?? "")
      .join("")
      .toUpperCase();
  }

  function planLabel(plan) {
    const labels = {
      free: "Gratis",
      guest: "Invitado",
      aula: "Aula",
      nova_monthly: "Nova mensual",
      nova_yearly: "Nova anual",
      nova_mensual: "Nova mensual",
      nova_anual: "Nova anual",
    };
    if (labels[plan]) return labels[plan];
    return String(plan || "Gratis")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function planColor(plan) {
    if (PLAN_COLORS[plan]) return PLAN_COLORS[plan];
    if (/anual|annual|year/i.test(plan)) return "#A45CFF";
    if (/mensual|month/i.test(plan)) return "#2EE6B8";
    return "#A45CFF";
  }

  function stats() {
    const summary = state.summary ?? {};
    const total = Number(summary.totalUsers ?? state.users.length ?? 0);
    return {
      total,
      registered: Number(summary.registeredUsers ?? 0),
      guests: Number(summary.guestUsers ?? 0),
      activeToday: Number(summary.activeToday ?? 0),
      sessionsToday: Number(summary.sessionsToday ?? 0),
      avgSession: Number(summary.avgSessionSeconds ?? 0),
      retention: total > 0 ? Math.round((Number(summary.retained7d ?? 0) / total) * 100) : 0,
      runsToday: Number(summary.runsToday ?? 0),
      gameplaySeconds: Number(summary.gameplaySeconds ?? 0),
    };
  }

  function setStatus(text, isError = false) {
    const element = $("#web-status");
    if (!element) return;
    element.textContent = text;
    element.classList.toggle("web-status--error", isError);
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
    });
    const payload = await response.json().catch(() => null);
    const code = payload?.error?.code;
    if (
      response.status === 401 ||
      (response.status === 403 && (code === "common.errors.forbidden" || !code))
    ) {
      window.location.replace(LOGIN_PATH);
      const error = new Error("unauthorized");
      error.code = "unauthorized";
      throw error;
    }
    if (!response.ok || !payload || payload.ok === false) {
      const error = new Error(code ?? "common.errors.server");
      error.code = code ?? "common.errors.server";
      throw error;
    }
    return payload;
  }

  function populatePlanFilter() {
    const select = $("#web-plan-filter");
    if (!select) return;
    const current = select.value;
    const plans = new Map();
    for (const user of state.users) plans.set(user.plan, planLabel(user.plan));
    select.innerHTML =
      '<option value="todos">Todos los planes</option>' +
      [...plans.entries()]
        .sort((left, right) => left[1].localeCompare(right[1], "es"))
        .map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`)
        .join("");
    select.value = plans.has(current) ? current : "todos";
    state.plan = select.value;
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
        meta: `${plural(summary.registered, "registrado", "registrados")} · ${plural(
          summary.guests,
          "invitado",
          "invitados"
        )}`,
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
        value: `${Math.round(summary.avgSession / 60)} min`,
        meta: "por sesión estimada",
        icon: "i-clock",
        color: "#FFB84D",
      }),
      kpiCard({
        label: "Sesiones hoy",
        value: fmtNumber.format(summary.sessionsToday),
        meta: `${plural(summary.runsToday, "partida", "partidas")} hoy`,
        icon: "i-globe",
        color: "#6C8CFF",
      }),
    ].join("");
  }

  function shortDate(iso) {
    const date = new Date(`${iso}T00:00:00`);
    return `${date.getDate()} ${new Intl.DateTimeFormat("es-ES", { month: "short" })
      .format(date)
      .replace(".", "")}`;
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
    const series = state.summary?.series ?? [];
    const container = $("#web-activity");
    if (!container) return;
    if (series.length === 0) {
      container.innerHTML = '<p class="kempty">Sin actividad en los últimos 14 días.</p>';
      $("#web-activity-meta").innerHTML = "";
      return;
    }

    const measured = Math.round(container.clientWidth);
    const width = measured > 40 ? measured : 720;
    const height = 238;
    const pad = { top: 14, right: 10, bottom: 26, left: 34 };
    const plotWidth = width - pad.left - pad.right;
    const innerHeight = height - pad.top - pad.bottom;
    const max = Math.max(...series.map((day) => Number(day.active) || 0), 1);
    const yMax = Math.max(5, Math.ceil((max * 1.15) / 5) * 5);
    const summary = stats();
    const labelStep = width < 480 ? 4 : 3;

    const points = series.map((day, index) => ({
      x: pad.left + (index * plotWidth) / Math.max(1, series.length - 1),
      y: pad.top + innerHeight - ((Number(day.active) || 0) / yMax) * innerHeight,
      day,
    }));

    const line = smoothPath(points);
    const area = `${line} L${points[points.length - 1].x.toFixed(1)},${(pad.top + innerHeight).toFixed(
      1
    )} L${points[0].x.toFixed(1)},${(pad.top + innerHeight).toFixed(1)} Z`;
    const lastIndex = series.length - 1;
    const lastStepIndex = Math.floor(lastIndex / labelStep) * labelStep;
    const includeLast = lastIndex === lastStepIndex || points[lastIndex].x - points[lastStepIndex].x >= 44;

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
          )} de media · ${point.day.runs} partidas</title></circle>`
      )
      .join("");

    const average = Math.round(series.reduce((sum, day) => sum + (Number(day.active) || 0), 0) / series.length);

    container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Usuarios activos en los últimos 14 días">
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
      <span>Máximo ${fmtNumber.format(max)}</span>
      <span>Media ${fmtNumber.format(average)}</span>
      <span>${plural(summary.sessionsToday, "sesión", "sesiones")} · ${plural(
      summary.runsToday,
      "partida",
      "partidas"
    )} hoy</span>`;
  }

  function renderMovements() {
    const movements = state.summary?.movements ?? [];
    $("#web-movements").innerHTML = movements.length
      ? movements
          .map((movement) => {
            const color = MOVEMENT_COLORS[movement.type] ?? "#9AA2B8";
            return `<li class="movement" style="--accent:${color}">
              <span class="movement-dot"></span>
              <div>
                <p><strong>${esc(movement.userName)}</strong> ${esc(movement.text)}</p>
                <time datetime="${esc(movement.at)}">${timeAgo(movement.at)}</time>
              </div>
            </li>`;
          })
          .join("")
      : '<li class="kempty">Sin movimientos recientes.</li>';
  }

  function renderSections() {
    const sections = state.summary?.sections ?? [];
    const total = sections.reduce((sum, section) => sum + (Number(section.seconds) || 0), 0);
    $("#web-time-total").textContent = fmtDuration(total);

    if (sections.length === 0) {
      $("#web-sections").innerHTML = '<p class="kempty">Aún no hay partidas registradas.</p>';
      return;
    }

    const max = Math.max(...sections.map((section) => Number(section.seconds) || 0), 1);
    $("#web-sections").innerHTML = sections
      .map((section, index) => {
        const value = Number(section.seconds) || 0;
        const color = SECTION_COLORS[index % SECTION_COLORS.length];
        return `<div class="usage-row" style="--accent:${color}">
          <span class="usage-label">${esc(section.label)}</span>
          <div class="usage-track"><span style="width:${((value / max) * 100).toFixed(1)}%"></span></div>
          <span class="usage-value">${fmtDuration(value)}</span>
        </div>`;
      })
      .join("");
  }

  function renderSessions() {
    const days = (state.summary?.series ?? []).slice(-7);
    if (days.length === 0) {
      $("#web-sessions").innerHTML = '<p class="kempty">Sin sesiones registradas.</p>';
      return;
    }
    const max = Math.max(...days.map((day) => Number(day.avgSeconds) || 0), 1);
    $("#web-sessions").innerHTML = days
      .map((day) => {
        const date = new Date(`${day.date}T00:00:00`);
        const weekday = fmtWeekday.format(date).replace(".", "");
        const seconds = Number(day.avgSeconds) || 0;
        const height = Math.max(8, (seconds / max) * 100);
        return `<div class="session-col" title="${shortDate(day.date)}: ${fmtAverage(
          seconds
        )} de media · ${day.sessions} sesiones">
          <span class="session-value">${Math.round(seconds / 60)}′</span>
          <div class="session-track"><span style="height:${height.toFixed(1)}%"></span></div>
          <span class="session-day">${weekday}</span>
        </div>`;
      })
      .join("");
  }

  function filteredUsers() {
    const query = state.query.trim().toLowerCase();
    return state.users
      .filter((user) => {
        if (state.plan !== "todos" && user.plan !== state.plan) return false;
        if (!query) return true;
        return `${user.name} ${user.email ?? ""}`.toLowerCase().includes(query);
      })
      .sort((left, right) => {
        const leftTime = left.lastSeenAt ? new Date(left.lastSeenAt).getTime() : 0;
        const rightTime = right.lastSeenAt ? new Date(right.lastSeenAt).getTime() : 0;
        return rightTime - leftTime;
      });
  }

  function renderUsers() {
    const users = filteredUsers();
    const total = stats().total;

    if (users.length === 0) {
      const message =
        state.users.length === 0
          ? "Aún no hay cuentas registradas."
          : "No hay usuarios con estos filtros.";
      $("#web-user-body").innerHTML = `<tr><td colspan="7" class="empty">${message}</td></tr>`;
    } else {
      $("#web-user-body").innerHTML = users
        .map((user) => {
          const color = planColor(user.plan);
          const isSelf = state.currentUser?.id === user.id;
          const lastSeen = user.lastSeenAt
            ? `<td class="muted-cell" title="${new Date(user.lastSeenAt).toLocaleString("es-ES")}">${timeAgo(
                user.lastSeenAt
              )}</td>`
            : '<td class="muted-cell">Nunca</td>';
          return `<tr>
            <td>
              <div class="user-cell">
                <span class="avatar" style="--accent:${color}">${esc(initials(user.name))}</span>
                <div class="user-copy" title="${esc(user.name)}${
            user.email ? ` — ${esc(user.email)}` : ""
          }">
                  <span class="user-name">${esc(user.name)}${
            user.role === "admin" ? '<span class="user-role">Admin</span>' : ""
          }</span>
                  <span class="user-email">${esc(user.email ?? "Sin correo")}</span>
                </div>
              </div>
            </td>
            <td><span class="plan" style="--accent:${color};color:${color};background:${rgba(
            color,
            0.1
          )};border-color:${rgba(color, 0.26)}">${esc(planLabel(user.plan))}</span></td>
            <td class="muted-cell">${fmtDate.format(new Date(user.joinedAt))}</td>
            ${lastSeen}
            <td class="time-cell" title="Tiempo estimado de sesión. Juego: ${fmtDuration(
              user.gameplaySeconds
            )} en ${user.runs} partidas.">${fmtDuration(user.usageSeconds)}</td>
            <td class="time-cell">${fmtNumber.format(user.sessions)}</td>
            <td>
              <button type="button" class="delete-btn" data-delete="${esc(user.id)}" ${
            isSelf ? 'disabled title="No puedes eliminar tu propia cuenta"' : 'title="Eliminar usuario"'
          } aria-label="Eliminar a ${esc(user.name)}">
                <svg class="icon"><use href="#i-trash"/></svg>
              </button>
            </td>
          </tr>`;
        })
        .join("");
    }

    $("#web-user-count").textContent = `${fmtNumber.format(total)} ${
      total === 1 ? "cuenta" : "cuentas"
    }`;
    $("#web-user-footer").textContent = `${users.length} de ${plural(
      total,
      "usuario",
      "usuarios"
    )}`;
  }

  let toastTimer = null;

  function toast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => element.classList.remove("is-visible"), 3200);
  }

  function openDeleteDialog(id) {
    const user = state.users.find((entry) => entry.id === id);
    if (!user) return;
    state.pendingDelete = user;
    const name = user.name || "Invitado";
    $("#delete-name").textContent = name;
    $("#delete-copy").innerHTML = `Se eliminará permanentemente a <strong>${esc(
      name
    )}</strong> y todos sus datos asociados. La acción no se puede deshacer.`;
    const input = $("#delete-confirm");
    input.value = "";
    const button = $("#confirm-delete");
    button.disabled = true;
    button.textContent = "Eliminar definitivamente";
    $("#delete-dialog").showModal();
    input.focus();
  }

  function closeDeleteDialog() {
    state.pendingDelete = null;
    $("#delete-dialog").close();
  }

  async function confirmDelete() {
    const user = state.pendingDelete;
    const input = $("#delete-confirm");
    if (!user || input.value.trim() !== user.name) return;
    const button = $("#confirm-delete");
    button.disabled = true;
    button.textContent = "Eliminando…";
    try {
      await api(`${API}/users/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        body: JSON.stringify({ confirm: input.value.trim() }),
      });
      closeDeleteDialog();
      toast(`Cuenta eliminada: ${user.name}.`);
      await loadData({ silent: true });
    } catch (error) {
      button.disabled = false;
      button.textContent = "Eliminar definitivamente";
      if (error.code === "novaris.delete.last_admin") {
        toast("No se puede eliminar al último administrador.");
      } else if (error.code === "novaris.delete.self") {
        toast("No puedes eliminar tu propia cuenta.");
      } else if (error.code === "novaris.delete.confirm_mismatch") {
        toast("La confirmación no coincide con el nombre.");
      } else if (error.code !== "unauthorized") {
        toast("No se pudo eliminar la cuenta.");
      }
    }
  }

  function renderAll() {
    renderKpis();
    renderActivity();
    renderMovements();
    renderSections();
    renderSessions();
    renderUsers();
  }

  async function loadData({ silent = false } = {}) {
    if (state.loading) return false;
    state.loading = true;
    if (!silent) setStatus("Cargando datos de la base de datos…");
    try {
      const [summary, usersPayload] = await Promise.all([
        api(`${API}/summary?days=14`),
        api(`${API}/users`),
      ]);
      state.summary = summary;
      state.users = Array.isArray(usersPayload.users) ? usersPayload.users : [];
      populatePlanFilter();
      renderAll();
      const updated = new Date(summary.updatedAt ?? Date.now());
      setStatus(
        `Datos reales · actualizado ${updated.toLocaleTimeString("es-ES", {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      );
      $("#sync-date").textContent = `Web ${updated.toLocaleDateString("es-ES")}`;
      return true;
    } catch (error) {
      if (error && error.code === "unauthorized") return false;
      setStatus("No se pudieron cargar los datos. Reintenta con Actualizar.", true);
      $("#web-kpis").innerHTML = "";
      $("#web-user-body").innerHTML =
        '<tr><td colspan="7" class="empty">Sin conexión con la base de datos.</td></tr>';
      $("#web-user-count").textContent = "—";
      $("#web-user-footer").textContent = "—";
      $("#web-sections").innerHTML = '<p class="kempty">Sin datos.</p>';
      $("#web-activity").innerHTML = "";
      $("#web-sessions").innerHTML = "";
      $("#web-movements").innerHTML = '<li class="kempty">Sin movimientos.</li>';
      console.error("[novaris] web data", error);
      return false;
    } finally {
      state.loading = false;
    }
  }

  async function loadCurrentUser() {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = await response.json();
      state.currentUser = payload?.user ?? null;
      const label = state.currentUser?.username ?? state.currentUser?.email ?? "Administrador";
      $("#admin-user").textContent = label;
    } catch {
      // La sesión ya está validada en el servidor para esta página.
    }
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
    if (!button || button.disabled) return;
    openDeleteDialog(button.dataset.delete);
  });

  $("#delete-confirm").addEventListener("input", (event) => {
    const user = state.pendingDelete;
    $("#confirm-delete").disabled = !user || event.target.value.trim() !== user.name;
  });

  $("#delete-confirm").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !$("#confirm-delete").disabled) {
      event.preventDefault();
      confirmDelete();
    }
  });

  $("#confirm-delete").addEventListener("click", confirmDelete);

  $("#cancel-delete").addEventListener("click", closeDeleteDialog);

  $("#delete-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeDeleteDialog();
  });

  $("#web-refresh").addEventListener("click", async () => {
    const ok = await loadData();
    if (ok) toast("Datos actualizados.");
  });

  $("#logout").addEventListener("click", async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // La redirección cierra la vista aunque la petición no llegue.
    }
    window.location.replace(LOGIN_PATH);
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

  loadCurrentUser();
  loadData();
})();
