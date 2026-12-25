// TUMO Astana focus area palette (https://astana.tumo.kz/).
// Student responses use Russian skill names. Parent summaries only have workshop titles.
const palette = [
  ["#ef1141", "Графический дизайн", "Graphic Design"],
  ["#903292", "Цифровая музыка", "Digital Music"],
  ["#737b34", "3D-моделирование", "3D Modeling"],
  ["#f1592a", "Кинопроизводство", "Filmmaking"],
  ["#f8a61a", "Анимация", "Animation"],
  ["#a2a17a", "Программирование", "Programming"],
  ["#b65a45", "Робототехника", "Robotics"],
  ["#8ac541", "Разработка игр", "Game Development"],
  ["#4b86c6", "Веб-разработка", "Web Development"],
  [
    "#c02130",
    "Моушн-дизайн",
    "Моушн-графика",
    "Motion Design",
    "Motion Graphics",
  ],
  ["#6066f9", "Генеративный ИИ", "Generative AI"],
];

const colors = new Map<string, string>();
for (const [color, ...names] of palette) {
  for (const name of names) colors.set(name.toLowerCase(), color);
}

export function trackColor(name: string) {
  const key = name
    .trim()
    .toLowerCase()
    .replace(/\s+(?:level|уровень)\s+\d+$/, "");
  return colors.get(key) ?? "var(--brand)";
}
