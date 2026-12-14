#!/usr/bin/env node
// Regenera admin/data.json y admin/data.js a partir de las incidencias públicas del repositorio
// y, si hay token, del tablero Novaris-proyect.
// Uso: node admin/sync.mjs
// Opcional: GITHUB_TOKEN=... para elevar el límite de la API y leer el estado del tablero.

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = process.env.NOVARIS_REPO ?? "maxim2008-serre/Novaris";
const TOKEN = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? "";
const API = `https://api.github.com/repos/${REPO}`;
const PROJECT_OWNER = process.env.NOVARIS_PROJECT_OWNER ?? "maxim2008-serre";
const PROJECT_NUMBER = Number(process.env.NOVARIS_PROJECT_NUMBER ?? 1);

const TEAM = [
  {
    login: "carlosbieravazquez-prog",
    name: "Carlos",
    role: "CEO · Marketing",
    initials: "CB",
    color: "#A45CFF",
  },
  {
    login: "maxim2008-serre",
    name: "Maxim",
    role: "Programación",
    initials: "MX",
    color: "#2EE6B8",
  },
  {
    login: "Alainest",
    name: "Alain",
    role: "Finanzas",
    initials: "AL",
    color: "#FFB84D",
  },
];

const FINANCE = {
  currency: "EUR",
  note: "Modelo del primer año. A partir del año 2 la sociedad pasa a PYME y esta previsión ya no aplica.",
  breakEven: {
    passesPerMonth: 84,
    mau: 3360,
    fixedCosts: 250,
    marginPerPass: 3,
  },
  funding: {
    target: 30000,
    months: 12,
    sources: ["Bootstrap", "FFF", "ENISA", "Lanzadera", "Wayra", "CEEI"],
  },
  years: [{ year: "Año 1", revenue: 2810, result: -690, centers: 1 }],
  stage: {
    from: "Siguiente etapa",
    label: "PYME",
    note: "A partir del año 2 la sociedad pasa a PYME. El modelo termina en el primer año.",
  },
  pricing: [
    { name: "Pase Nova", price: "4,99 €/mes", detail: "o 39,99 €/año" },
    { name: "Cosméticos", price: "1,99–4,99 €", detail: "compra única" },
    { name: "Aula", price: "690 €/año", detail: "por centro educativo" },
  ],
};

const PROJECT_STATUS = {
  "to do": "backlog",
  todo: "backlog",
  backlog: "backlog",
  pendiente: "backlog",
  approved: "aprobado",
  aprobada: "aprobado",
  aprobado: "aprobado",
  doing: "en-curso",
  "in progress": "en-curso",
  "en curso": "en-curso",
  done: "hecho",
  hecho: "hecho",
  hecha: "hecho",
};

async function api(path) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "novaris-admin-sync",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

  const response = await fetch(`${API}${path}`, { headers });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`${response.status} ${response.statusText} — ${path}${body ? `\n${body}` : ""}`);
  }
  return response.json();
}

async function fetchIssues() {
  const issues = [];
  for (let page = 1; ; page += 1) {
    const batch = await api(`/issues?state=all&per_page=100&page=${page}`);
    issues.push(...batch.filter((issue) => !issue.pull_request));
    if (batch.length < 100) break;
  }
  return issues;
}

async function fetchProjectStatuses() {
  if (!TOKEN) return new Map();

  const query = `query ProjectStatuses($owner: String!, $number: Int!, $cursor: String) {
    user(login: $owner) {
      projectV2(number: $number) {
        items(first: 100, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            content {
              __typename
              ... on Issue { number }
            }
            fieldValues(first: 20) {
              nodes {
                __typename
                ... on ProjectV2ItemFieldSingleSelectValue {
                  name
                  field { ... on ProjectV2SingleSelectField { name } }
                }
              }
            }
          }
        }
      }
    }
  }`;

  const statuses = new Map();
  let cursor = null;

  while (true) {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
        "User-Agent": "novaris-admin-sync",
      },
      body: JSON.stringify({
        query,
        variables: { owner: PROJECT_OWNER, number: PROJECT_NUMBER, cursor },
      }),
    });

    if (!response.ok) {
      throw new Error(`GraphQL ${response.status} ${response.statusText}`);
    }

    const payload = await response.json();
    if (payload.errors?.length) {
      throw new Error(payload.errors.map((error) => error.message).join("; "));
    }

    const items = payload.data?.user?.projectV2?.items;
    if (!items) throw new Error("No se pudo leer Novaris-proyect");

    for (const item of items.nodes) {
      const number = item.content?.number;
      if (!number) continue;
      const statusValue = item.fieldValues.nodes.find(
        (value) => value.field?.name === "Status" && value.name
      );
      if (!statusValue) continue;
      const label = statusValue.name;
      const key = PROJECT_STATUS[label.trim().toLowerCase()] ?? null;
      if (key) statuses.set(number, { key, label });
    }

    if (!items.pageInfo.hasNextPage) break;
    cursor = items.pageInfo.endCursor;
  }

  return statuses;
}

function statusOf(issue, projectStatus) {
  if (issue.state === "closed") return "hecho";
  if (projectStatus?.key === "hecho") return "hecho";
  if (projectStatus?.key === "en-curso") return "en-curso";
  if (issue.labels.some((label) => label.name === "en-curso")) return "en-curso";
  if (projectStatus?.key === "aprobado") return "aprobado";
  return "backlog";
}

function normalizeIssue(issue, projectStatus) {
  const assignee = issue.assignees?.[0]?.login ?? null;
  const member = TEAM.find((person) => person.login === assignee);
  return {
    number: issue.number,
    title: issue.title,
    state: issue.state,
    status: statusOf(issue, projectStatus),
    projectStatus: projectStatus?.key ?? null,
    projectStatusLabel: projectStatus?.label ?? null,
    assignee,
    assigneeName: member?.name ?? "Sin asignar",
    labels: issue.labels.map((label) => ({
      name: label.name,
      color: `#${label.color}`,
    })),
    createdAt: issue.created_at,
    closedAt: issue.closed_at,
    url: issue.html_url,
  };
}

async function main() {
  const raw = await fetchIssues();

  let projectStatuses = new Map();
  if (TOKEN) {
    try {
      projectStatuses = await fetchProjectStatuses();
      console.log(`Tablero: ${projectStatuses.size} estados leídos de Novaris-proyect`);
    } catch (error) {
      console.warn(`Tablero no disponible (${error.message}); se usa la etiqueta en-curso`);
    }
  } else {
    console.log("Sin GITHUB_TOKEN: el estado se deriva de las incidencias y de la etiqueta en-curso");
  }

  const issues = raw
    .map((issue) => normalizeIssue(issue, projectStatuses.get(issue.number)))
    .sort((a, b) => b.number - a.number);

  const done = issues.filter((issue) => issue.status === "hecho").length;
  const doing = issues.filter((issue) => issue.status === "en-curso").length;
  const approved = issues.filter((issue) => issue.status === "aprobado").length;
  const pending = issues.filter((issue) => issue.status === "backlog").length;
  const closed = issues.filter((issue) => issue.state === "closed").length;
  const open = issues.length - closed;

  const team = TEAM.map((person) => {
    const own = issues.filter((issue) => issue.assignee === person.login);
    const ownDone = own.filter((issue) => issue.status === "hecho").length;
    return {
      ...person,
      total: own.length,
      done: ownDone,
      remaining: own.length - ownDone,
      closed: own.filter((issue) => issue.state === "closed").length,
      open: own.filter((issue) => issue.state === "open").length,
      progress: own.length === 0 ? 0 : Math.round((ownDone / own.length) * 100),
    };
  });

  const labelCounts = new Map();
  for (const issue of issues) {
    for (const label of issue.labels) {
      const entry = labelCounts.get(label.name) ?? { name: label.name, color: label.color, count: 0 };
      entry.count += 1;
      labelCounts.set(label.name, entry);
    }
  }

  const data = {
    generatedAt: new Date().toISOString(),
    repo: REPO,
    repoUrl: `https://github.com/${REPO}`,
    issuesUrl: `https://github.com/${REPO}/issues`,
    project: {
      name: "Novaris-proyect",
      url: `https://github.com/users/${PROJECT_OWNER}/projects/${PROJECT_NUMBER}`,
      statuses: projectStatuses.size,
    },
    counts: { total: issues.length, open, closed, done, doing, approved, pending },
    team,
    labels: [...labelCounts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    issues,
    finance: FINANCE,
  };

  const json = JSON.stringify(data, null, 2);
  await writeFile(join(HERE, "data.json"), `${json}\n`, "utf8");
  await writeFile(join(HERE, "data.js"), `window.NOVARIS_DATA = ${json};\n`, "utf8");

  const summary = team.map((person) => `${person.name} ${person.done}/${person.total}`).join(" · ");
  console.log(
    `Novaris: ${issues.length} tareas · ${pending} pendientes · ${approved} aprobadas · ${doing} en curso · ${done} hechas`
  );
  console.log(summary);
  console.log("Escrito admin/data.json y admin/data.js");
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
