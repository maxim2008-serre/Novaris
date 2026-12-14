(() => {
  "use strict";

  const data = window.NOVARIS_DATA;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  if (!data) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      '<p class="empty">No hay datos. Ejecuta <code>node admin/sync.mjs</code> y vuelve a cargar la página.</p>'
    );
    return;
  }

  const ISSUES = data.issues;
  const TEAM = data.team;
  const FINANCE = data.finance;

  const STATUS = {
    hecho: { label: "Hecha", className: "state--hecho" },
    "en-curso": { label: "En curso", className: "state--en-curso" },
    aprobado: { label: "Aprobada", className: "state--aprobado" },
    backlog: { label: "Pendiente", className: "state--backlog" },
  };

  const ROUTES = {
    resumen: "Resumen",
    web: "Web",
    tareas: "Tareas",
    tablero: "Tablero",
    equipo: "Equipo",
    finanzas: "Finanzas",
  };

  const COLUMNS = [
    { key: "backlog", title: "Pendientes", color: "#9AA2B8" },
    { key: "aprobado", title: "Aprobadas", color: "#A45CFF" },
    { key: "en-curso", title: "En curso", color: "#FFB84D" },
    { key: "hecho", title: "Hechas", color: "#2EE6B8" },
  ].filter((column) => column.key !== "aprobado" || ISSUES.some((issue) => issue.status === "aprobado"));

  const state = {
    person: "todos",
    status: "todas",
    query: "",
  };

  const fmtNumber = new Intl.NumberFormat("es-ES");
  const fmtDate = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" });
  const fmtLongDate = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const fmtMoney = new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: FINANCE.currency || "EUR",
    maximumFractionDigits: 0,
  });

  const ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
  const safeColor = (value) => (/^#[0-9a-f]{6}$/i.test(value) ? value : "#9AA2B8");

  function rgba(hex, alpha) {
    const value = safeColor(hex).slice(1);
    const red = parseInt(value.slice(0, 2), 16);
    const green = parseInt(value.slice(2, 4), 16);
    const blue = parseInt(value.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  const member = (login) => TEAM.find((person) => person.login === login) ?? null;

  function avatar(person, extra = "") {
    const color = person ? person.color : "#9AA2B8";
    const initials = person ? person.initials : "?";
    const name = person ? person.name : "Sin asignar";
    return `<span class="avatar ${extra}" style="--accent:${color}" title="${esc(name)}">${esc(initials)}</span>`;
  }

  function labelChips(labels) {
    return labels
      .map((label) => {
        const color = safeColor(label.color);
        return `<span class="label" style="--label:${color};color:${color};background:${rgba(
          color,
          0.1
        )};border-color:${rgba(color, 0.26)}">${esc(label.name)}</span>`;
      })
      .join("");
  }

  function statePill(status) {
    const meta = STATUS[status] ?? STATUS.backlog;
    return `<span class="state ${meta.className}">${meta.label}</span>`;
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
    const { total, open, done, doing, approved } = data.counts;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    $("#kpis").innerHTML = [
      kpiCard({
        label: "Tareas totales",
        value: fmtNumber.format(total),
        meta: `${fmtNumber.format(open)} abiertas`,
        icon: "i-list",
        color: "#F1F3FF",
      }),
      kpiCard({
        label: "Completadas",
        value: fmtNumber.format(done),
        meta: `${percent}% del total`,
        icon: "i-check",
        color: "#2EE6B8",
      }),
      kpiCard({
        label: "En curso",
        value: fmtNumber.format(doing),
        meta: `${fmtNumber.format(approved)} aprobadas`,
        icon: "i-clock",
        color: "#FFB84D",
      }),
      kpiCard({
        label: "Equipo",
        value: String(TEAM.length),
        meta: `${TEAM[0]?.total ?? 0} tareas por persona`,
        icon: "i-users",
        color: "#A45CFF",
      }),
    ].join("");
  }

  function renderTeamMini() {
    $("#team-mini").innerHTML = TEAM.map(
      (person) => `<div class="team-row" style="--accent:${person.color}">
        ${avatar(person)}
        <div class="team-copy">
          <span class="team-name">${esc(person.name)}</span>
          <span class="team-role">${esc(person.role)}</span>
          <div class="track"><span style="width:${person.progress}%"></span></div>
        </div>
        <span class="team-count"><strong>${person.done}</strong> / ${person.total}</span>
      </div>`
    ).join("");
  }

  function renderFinanceMini() {
    const cells = [
      [fmtNumber.format(FINANCE.breakEven.passesPerMonth), "pases/mes para el BEP"],
      [fmtNumber.format(FINANCE.breakEven.mau), "usuarios activos"],
      [fmtMoney.format(FINANCE.funding.target), `financiación a ${FINANCE.funding.months} meses`],
      [fmtMoney.format(FINANCE.breakEven.fixedCosts), "costes fijos al mes"],
    ];
    $("#finance-mini").innerHTML = cells
      .map(
        ([value, label]) =>
          `<div class="finance-cell"><strong>${value}</strong><span>${esc(label)}</span></div>`
      )
      .join("");
  }

  function renderLabels() {
    const labels = data.labels.slice(0, 8);
    const max = Math.max(1, ...labels.map((label) => label.count));
    $("#label-total").textContent = `${data.labels.length} etiquetas`;
    $("#label-bars").innerHTML = labels
      .map((label) => {
        const color = safeColor(label.color);
        return `<div class="label-row" style="--label:${color}">
          <span class="label-name" title="${esc(label.name)}">${esc(label.name)}</span>
          <div class="label-track"><span style="width:${((label.count / max) * 100).toFixed(1)}%"></span></div>
          <span class="label-count">${label.count}</span>
        </div>`;
      })
      .join("");
  }

  function renderRecent() {
    const recent = ISSUES.filter((issue) => issue.state === "closed" && issue.closedAt)
      .sort((a, b) => new Date(b.closedAt) - new Date(a.closedAt))
      .slice(0, 6);

    $("#recent").innerHTML = recent.length
      ? recent
          .map(
            (issue) => `<li><a href="${issue.url}" target="_blank" rel="noreferrer">
              <span class="num">#${issue.number}</span>
              <span class="title">${esc(issue.title)}</span>
              <time datetime="${issue.closedAt}">${fmtDate.format(new Date(issue.closedAt))}</time>
            </a></li>`
          )
          .join("")
      : '<li><p class="kempty">Sin actividad reciente.</p></li>';
  }

  function renderPersonChips() {
    const people = [
      { login: "todos", name: "Todos", color: "#9AA2B8", total: data.counts.total },
      ...TEAM,
    ];
    const html = people
      .map((person) => {
        const active = state.person === person.login;
        return `<button type="button" class="chip${active ? " is-active" : ""}" data-person="${
          person.login
        }" style="--accent:${person.color}" aria-pressed="${active}">${esc(
          person.name
        )} <span>${person.total}</span></button>`;
      })
      .join("");
    $("#person-chips").innerHTML = html;
    $("#kanban-chips").innerHTML = html;
  }

  function filteredIssues() {
    const query = state.query.trim().toLowerCase();
    return ISSUES.filter((issue) => {
      if (state.person !== "todos" && issue.assignee !== state.person) return false;
      if (state.status !== "todas" && issue.state !== state.status) return false;
      if (!query) return true;
      const haystack = `${issue.number} ${issue.title} ${issue.assigneeName} ${issue.labels
        .map((label) => label.name)
        .join(" ")}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  function renderTasks() {
    const list = filteredIssues();
    const body = $("#task-body");

    if (list.length === 0) {
      body.innerHTML = '<tr><td colspan="5" class="empty">No hay tareas con estos filtros.</td></tr>';
    } else {
      body.innerHTML = list
        .map((issue) => {
          const person = member(issue.assignee);
          const who = person
            ? `${avatar(person, "avatar--sm")}${esc(person.name)}`
            : `${avatar(null, "avatar--sm")}Sin asignar`;
          return `<tr>
            <td class="num">#${issue.number}</td>
            <td><a class="task-link" href="${issue.url}" target="_blank" rel="noreferrer">${esc(
              issue.title
            )}<svg class="icon"><use href="#i-external"/></svg></a></td>
            <td><div class="labels">${labelChips(issue.labels)}</div></td>
            <td><div class="person">${who}</div></td>
            <td>${statePill(issue.status)}</td>
          </tr>`;
        })
        .join("");
    }

    $("#task-count").textContent = `${fmtNumber.format(list.length)} de ${fmtNumber.format(
      ISSUES.length
    )} tareas`;
  }

  function renderKanban() {
    const list = ISSUES.filter(
      (issue) => state.person === "todos" || issue.assignee === state.person
    );
    const person = member(state.person);
    $("#board-hint").textContent = `${list.length} tareas · ${
      person ? person.name : "todo el equipo"
    }`;

    $("#kanban").innerHTML = COLUMNS.map((column) => {
      const items = list
        .filter((issue) => issue.status === column.key)
        .sort((a, b) => b.number - a.number);
      const cards = items
        .map((issue) => {
          const owner = member(issue.assignee);
          const accent = owner ? owner.color : "#9AA2B8";
          return `<a class="kcard" href="${issue.url}" target="_blank" rel="noreferrer" style="--accent:${accent}">
            <div class="kcard-top">
              <span class="knum">#${issue.number}</span>
              <span class="kperson">${owner ? esc(owner.initials) : "?"}</span>
            </div>
            <p class="ktitle">${esc(issue.title)}</p>
            ${issue.labels.length ? `<div class="klabels">${labelChips(issue.labels)}</div>` : ""}
          </a>`;
        })
        .join("");

      return `<section class="kcolumn" style="--accent:${column.color}" aria-label="${column.title}">
        <header class="khead">
          <span class="dot"></span>
          <h2>${column.title}</h2>
          <span class="kcount">${items.length}</span>
        </header>
        <div class="kbody">${cards || '<p class="kempty">Sin tareas.</p>'}</div>
      </section>`;
    }).join("");
  }

  function renderTeam() {
    $("#team-grid").innerHTML = TEAM.map((person) => {
      const issuesUrl = `${data.issuesUrl}?q=${encodeURIComponent(`assignee:${person.login}`)}`;
      return `<article class="member" style="--accent:${person.color}">
        <div class="member-head">
          ${avatar(person)}
          <div class="member-id">
            <h2>${esc(person.name)}</h2>
            <p>${esc(person.role)}</p>
          </div>
          <a class="member-gh" href="https://github.com/${person.login}" target="_blank" rel="noreferrer" title="Perfil de ${esc(
            person.name
          )} en GitHub" aria-label="Perfil de ${esc(person.name)} en GitHub">
            <svg class="icon icon--fill"><use href="#i-github"/></svg>
          </a>
        </div>
        <div class="member-stats">
          <div class="member-stat"><strong>${person.total}</strong><span>Tareas</span></div>
          <div class="member-stat"><strong>${person.done}</strong><span>Hechas</span></div>
          <div class="member-stat"><strong>${person.remaining}</strong><span>Pendientes</span></div>
        </div>
        <div class="member-progress"><span>Progreso</span><strong>${person.progress}%</strong></div>
        <div class="track"><span style="width:${person.progress}%"></span></div>
        <a class="member-link" href="${issuesUrl}" target="_blank" rel="noreferrer">Ver sus tareas <svg class="icon"><use href="#i-arrow"/></svg></a>
      </article>`;
    }).join("");

    const total = TEAM.reduce((sum, person) => sum + person.total, 0) || 1;
    $("#balance-bar").innerHTML = TEAM.map(
      (person) =>
        `<span style="width:${((person.total / total) * 100).toFixed(2)}%;--accent:${
          person.color
        }" title="${esc(person.name)}: ${person.total} tareas"></span>`
    ).join("");
    $("#balance-legend").innerHTML = TEAM.map(
      (person) =>
        `<div style="--accent:${person.color}"><i></i>${esc(person.name)} · ${person.total}</div>`
    ).join("");
  }

  function renderFinance() {
    $("#finance-kpis").innerHTML = [
      kpiCard({
        label: "Punto de equilibrio",
        value: `${fmtNumber.format(FINANCE.breakEven.passesPerMonth)} pases`,
        meta: "al mes",
        icon: "i-wallet",
        color: "#2EE6B8",
      }),
      kpiCard({
        label: "Usuarios activos",
        value: fmtNumber.format(FINANCE.breakEven.mau),
        meta: "para cubrir costes",
        icon: "i-users",
        color: "#A45CFF",
      }),
      kpiCard({
        label: "Financiación",
        value: fmtMoney.format(FINANCE.funding.target),
        meta: `fase inicial · ${FINANCE.funding.months} meses`,
        icon: "i-check",
        color: "#FFB84D",
      }),
      kpiCard({
        label: "Costes fijos",
        value: fmtMoney.format(FINANCE.breakEven.fixedCosts),
        meta: "al mes",
        icon: "i-clock",
        color: "#FF8CA0",
      }),
    ].join("");

    const max = Math.max(...FINANCE.years.map((year) => year.revenue), 1);
    const forecast = FINANCE.years
      .map((year) => {
        const width = Math.max(2, (year.revenue / max) * 100);
        const negative = year.result < 0;
        const sign = year.result > 0 ? "+" : "";
        const centers = `${year.centers} ${year.centers === 1 ? "centro" : "centros"}`;
        return `<article class="year">
          <div class="year-head">
            <h3>${year.year}</h3>
            <span class="result${negative ? " result--neg" : ""}">${sign}${fmtNumber.format(
          year.result
        )} €</span>
          </div>
          <p class="year-revenue">${fmtNumber.format(year.revenue)} €</p>
          <span class="year-label">ingresos previstos</span>
          <div class="year-bar"><span style="width:${width.toFixed(1)}%"></span></div>
          <div class="year-foot"><span>${centers}</span><span>resultado</span></div>
        </article>`;
      })
      .join("");

    const stage = FINANCE.stage
      ? `<article class="year year--future">
          <div class="year-head">
            <h3>${esc(FINANCE.stage.from)}</h3>
            <span class="badge badge--violet">${esc(FINANCE.stage.label)}</span>
          </div>
          <p class="year-revenue">Nueva etapa</p>
          <span class="year-label">Fuera de la previsión</span>
          <p class="year-stage">${esc(FINANCE.stage.note)}</p>
        </article>`
      : "";

    $("#years").innerHTML = forecast + stage;

    $("#finance-note").textContent = FINANCE.note;

    $("#pricing").innerHTML = FINANCE.pricing
      .map(
        (item) => `<div class="price-row">
          <div>
            <span class="price-name">${esc(item.name)}</span>
            <span class="price-detail">${esc(item.detail)}</span>
          </div>
          <span class="price-value">${esc(item.price)}</span>
        </div>`
      )
      .join("");

    const rows = [
      ["Pases al mes", fmtNumber.format(FINANCE.breakEven.passesPerMonth)],
      ["Usuarios activos", fmtNumber.format(FINANCE.breakEven.mau)],
      ["Margen por pase", fmtMoney.format(FINANCE.breakEven.marginPerPass)],
      ["Costes fijos", `${fmtMoney.format(FINANCE.breakEven.fixedCosts)}/mes`],
      [
        "Financiación",
        `${fmtMoney.format(FINANCE.funding.target)} · ${FINANCE.funding.months} meses`,
      ],
      ["Fuentes", FINANCE.funding.sources.join(" · ")],
    ];
    $("#be-list").innerHTML = rows
      .map(
        ([label, value]) =>
          `<div class="be-row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`
      )
      .join("");
  }

  function renderStatic() {
    $("#sync-date").textContent = fmtLongDate.format(new Date(data.generatedAt));
    $("#top-counts").textContent = `${data.counts.total} tareas · ${data.counts.done} hechas`;
  }

  function activeRoute() {
    const route = location.hash.replace(/^#/, "");
    return Object.prototype.hasOwnProperty.call(ROUTES, route) ? route : "resumen";
  }

  function showRoute() {
    const route = activeRoute();
    $$(".view").forEach((view) => {
      view.classList.toggle("is-active", view.dataset.view === route);
    });
    $$("[data-nav]").forEach((link) => {
      const active = link.dataset.nav === route;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    $("#crumb").textContent = ROUTES[route];
    document.title = `${ROUTES[route]} · Novaris`;
    window.scrollTo(0, 0);
  }

  $("#q").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderTasks();
  });

  $("#state-filter").addEventListener("change", (event) => {
    state.status = event.target.value;
    renderTasks();
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-person]");
    if (!button) return;
    state.person = button.dataset.person;
    renderPersonChips();
    renderTasks();
    renderKanban();
  });

  $("#reload").addEventListener("click", () => window.location.reload());
  window.addEventListener("hashchange", showRoute);

  renderStatic();
  renderKpis();
  renderTeamMini();
  renderFinanceMini();
  renderLabels();
  renderRecent();
  renderPersonChips();
  renderTasks();
  renderKanban();
  renderTeam();
  renderFinance();
  showRoute();
})();
