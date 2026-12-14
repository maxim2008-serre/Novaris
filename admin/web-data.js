// Datos de ejemplo del apartado Web. No contienen información real de usuarios.
(() => {
  const now = new Date();

  const daysAgo = (days, hour = 10, minute = 0) => {
    const date = new Date(now);
    date.setDate(date.getDate() - days);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  const minutesAgo = (minutes) => new Date(now.getTime() - minutes * 60000).toISOString();

  const people = [
    ["Lucía Ferrer", "lucia.ferrer@example.com", "Nova anual", 142, 6, 84200, 112, 4, [58, 18, 12, 12]],
    ["Mateo Salas", "mateo.salas@example.com", "Gratis", 38, 22, 18600, 31, 2, [62, 10, 8, 20]],
    ["Sofía Rincón", "sofia.rincon@example.com", "Nova mensual", 76, 48, 52400, 74, 3, [54, 20, 14, 12]],
    ["Daniel Okafor", "daniel.okafor@example.com", "Nova anual", 201, 95, 132600, 168, 5, [60, 15, 13, 12]],
    ["Elena Petrova", "elena.petrova@example.com", "Aula", 118, 140, 96800, 121, 6, [52, 22, 10, 16]],
    ["Hugo Marchand", "hugo.marchand@example.com", "Gratis", 12, 210, 9200, 14, 1, [70, 8, 6, 16]],
    ["Valeria Núñez", "valeria.nunez@example.com", "Nova mensual", 64, 320, 47100, 63, 3, [55, 19, 12, 14]],
    ["Iván Castellanos", "ivan.castellanos@example.com", "Gratis", 27, 520, 12800, 22, 1, [66, 10, 8, 16]],
    ["Noa Vidal", "noa.vidal@example.com", "Nova anual", 155, 780, 88400, 104, 4, [57, 17, 14, 12]],
    ["Tomás Aguirre", "tomas.aguirre@example.com", "Nova mensual", 43, 1100, 35600, 48, 2, [53, 21, 12, 14]],
    ["Alba Serrano", "alba.serrano@example.com", "Gratis", 8, 1380, 4300, 7, 1, [72, 6, 7, 15]],
    ["Marco Bellini", "marco.bellini@example.com", "Nova anual", 188, 300, 118300, 143, 2, [59, 16, 13, 12]],
    ["Inés Campos", "ines.campos@example.com", "Aula", 96, 480, 74200, 89, 3, [51, 24, 11, 14]],
    ["Yuki Tanaka", "yuki.tanaka@example.com", "Nova mensual", 58, 700, 42900, 57, 1, [56, 18, 12, 14]],
    ["Pablo Herrera", "pablo.herrera@example.com", "Gratis", 21, 900, 9800, 16, 1, [68, 9, 7, 16]],
    ["Clara Mendes", "clara.mendes@example.com", "Nova anual", 173, 1150, 101500, 126, 2, [57, 19, 12, 12]],
    ["Adrián Rojas", "adrian.rojas@example.com", "Nova mensual", 33, 1380, 26400, 36, 1, [54, 20, 10, 16]],
    ["Lena Fischer", "lena.fischer@example.com", "Aula", 134, 9600, 81200, 97, 0, [50, 25, 11, 14]],
    ["Diego Fuentes", "diego.fuentes@example.com", "Gratis", 17, 12800, 7100, 12, 0, [65, 11, 8, 16]],
    ["Nora Haddad", "nora.haddad@example.com", "Nova anual", 221, 16500, 142800, 179, 0, [61, 15, 12, 12]],
    ["Sergio Blanco", "sergio.blanco@example.com", "Gratis", 30, 21000, 2600, 5, 0, [70, 7, 6, 17]],
    ["Maya Lindqvist", "maya.lindqvist@example.com", "Nova mensual", 49, 27200, 38200, 52, 0, [55, 18, 13, 14]],
    ["Julia Ortiz", "julia.ortiz@example.com", "Gratis", 29, 33500, 11400, 19, 0, [67, 10, 8, 15]],
    ["Andrés Molina", "andres.molina@example.com", "Nova anual", 165, 40800, 93200, 114, 0, [58, 17, 13, 12]],
    ["Emma Laurent", "emma.laurent@example.com", "Aula", 87, 49300, 68800, 82, 0, [52, 23, 11, 14]],
    ["Rafa Estévez", "rafa.estevez@example.com", "Gratis", 60, 58000, 5400, 9, 0, [69, 9, 7, 15]],
    ["Paula Duarte", "paula.duarte@example.com", "Nova mensual", 71, 66500, 44100, 59, 0, [56, 18, 12, 14]],
    ["Kenji Mori", "kenji.mori@example.com", "Gratis", 90, 74200, 15800, 24, 0, [64, 11, 9, 16]],
    ["Sara Iglesias", "sara.iglesias@example.com", "Nova anual", 193, 83000, 124600, 152, 0, [60, 16, 12, 12]],
    ["Bruno Costa", "bruno.costa@example.com", "Aula", 109, 91500, 77700, 91, 0, [51, 24, 11, 14]],
    ["Alicia Romero", "alicia.romero@example.com", "Gratis", 3, 18, 1200, 2, 1, [71, 6, 6, 17]],
    ["Omar Benítez", "omar.benitez@example.com", "Nova mensual", 120, 118000, 20300, 28, 0, [54, 20, 12, 14]],
  ];

  const users = people.map(
    ([name, email, plan, joinedDays, lastSeenMinutes, totalSeconds, sessions, sessionsToday, split], index) => {
      const [missions, base, shop, ranking] = split;
      return {
        id: `u-${String(index + 1).padStart(3, "0")}`,
        name,
        email,
        plan,
        joinedAt: daysAgo(joinedDays, 11, 20),
        lastSeenAt: minutesAgo(lastSeenMinutes),
        totalSeconds,
        sessions,
        sessionsToday,
        sections: {
          misiones: Math.round((totalSeconds * missions) / 100),
          base: Math.round((totalSeconds * base) / 100),
          tienda: Math.round((totalSeconds * shop) / 100),
          ranking: Math.round((totalSeconds * ranking) / 100),
        },
      };
    }
  );

  const activity = [11, 13, 12, 15, 16, 14, 17, 18, 16, 19, 18, 21, 20, 18];
  const sessions = [34, 41, 38, 47, 52, 44, 53, 58, 50, 61, 57, 66, 63, 43];
  const averageMinutes = [9.4, 10.2, 9.8, 11.5, 12.1, 10.8, 12.6, 13.2, 11.9, 13.8, 12.9, 14.6, 13.7, 12.4];

  const series = activity.map((active, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (activity.length - 1 - index));
    return {
      date: date.toISOString().slice(0, 10),
      active,
      sessions: sessions[index],
      avgSeconds: Math.round(averageMinutes[index] * 60),
    };
  });

  const byName = new Map(users.map((user) => [user.name, user.id]));
  const rawMovements = [
    ["mision", "Lucía Ferrer", "completó «Señal débil» en 4 min", 4],
    ["mision", "Alicia Romero", "completó su primer reto", 18],
    ["compra", "Daniel Okafor", "renovó el pase Nova anual", 46],
    ["sesion", "Elena Petrova", "cerró una sesión de 18 min", 72],
    ["mision", "Noa Vidal", "terminó «Circuito Nova» sin fallos", 95],
    ["registro", "Hugo Marchand", "activó una cuenta de Aula", 140],
    ["compra", "Valeria Núñez", "compró el cosmético «Trazo Nova»", 210],
    ["mision", "Mateo Salas", "alcanzó una racha de 7 días", 320],
    ["sesion", "Sofía Rincón", "exploró la Base 3D", 420],
    ["compra", "Inés Campos", "activó el plan Aula para su centro", 600],
  ];

  const movements = rawMovements.map(([type, name, text, minutes], index) => ({
    id: `m-${index + 1}`,
    type,
    userId: byName.get(name),
    userName: name,
    text,
    at: minutesAgo(minutes),
  }));

  window.NOVARIS_WEB = {
    generatedAt: now.toISOString(),
    source: "demo",
    users,
    series,
    movements,
  };
})();
