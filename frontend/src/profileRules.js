// The same minimums the API enforces (backend/app/schemas.py).
const enough = list => new Set((list || []).map(x => x.toLowerCase())).size >= 2;
const filled = (text, length = 1) => (text || "").trim().length >= length;

/** The first thing still missing, with the form step it is on, or null. */
export function missingField(profile) {
  if (!filled(profile.name, 2)) return { step: 0, message: "Enter your full name." };
  if (!filled(profile.course, 2)) return { step: 0, message: "Enter your course." };
  if (!filled(profile.year)) return { step: 0, message: "Choose your year." };
  if (!enough(profile.skills)) return { step: 1, message: "Add at least 2 skills." };
  if (!enough(profile.interests)) return { step: 1, message: "Add at least 2 interests." };
  if (!filled(profile.looking_for)) return { step: 2, message: "Say what you are looking for." };
  return null;
}
