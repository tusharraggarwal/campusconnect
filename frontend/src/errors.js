// FastAPI sends `detail` as a string, or as a list of objects for validation errors.
export function errorMessage(detail, fallback = "Something went wrong.") {
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map(item => {
        const field = item.loc?.filter(part => part !== "body").join(" ");
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join("; ");
  }
  return fallback;
}
