// Colors for live cursors and avatars. All readable with white text.
const USER_COLORS = [
  "#2563eb", // blue
  "#9333ea", // purple
  "#db2777", // pink
  "#dc2626", // red
  "#ea580c", // orange
  "#16a34a", // green
  "#0d9488", // teal
  "#4f46e5", // indigo
];

// Turns a user ID into one of the colors above. The same ID always gives
// the same color, so a person keeps their color in every tab and session
// without us storing it anywhere.
export function colorForUser(userId: string) {
  let hash = 0;

  for (let i = 0; i < userId.length; i++) {
    // A tiny, classic string hash ("djb2"-style): mix in each character.
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }

  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
}

// "Shruti Mathews" -> "SM", "alex" -> "A"
export function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
