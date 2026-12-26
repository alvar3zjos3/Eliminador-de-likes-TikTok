const invalid = () => {
  throw new Error("badRules");
};
const name = /^@[a-z0-9._]{1,64}$/i;
const tag = /^#[\p{L}\p{N}\p{M}_]+$/u;
const normalize = (s) => s.normalize("NFC").toLowerCase();
function day(value) {
  if (!value) return "";
  if (
    !/^\d{4}-\d\d-\d\d$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    invalid();
  return value;
}
function split(value, prefix, accept) {
  if (!value) return [];
  if (typeof value !== "string" || value.length > 500) invalid();
  return value.split(",").map((token) => {
    let v = normalize(token.trim());
    if (prefix && !v.startsWith(prefix)) v = prefix + v;
    if (!accept(v)) invalid();
    return v;
  });
}
export function rules(input = {}) {
  const from = day(input.after),
    to = day(input.before);
  if (from && to && to < from) invalid();
  const creators = split(input.authors, "@", (v) => name.test(v));
  const tags = split(input.tags, "#", (v) => tag.test(v));
  const keep = split(
    input.exclude,
    "",
    (v) => name.test(v) || tag.test(v) || /^[1-9]\d{0,19}$/.test(v),
  );
  const protectedCreators = keep.some((v) => v.startsWith("@"));
  const protectedTags = keep.some((v) => v.startsWith("#"));
  return (item) => {
    if (
      (from || to) &&
      (!item.date || item.date < from || (to && item.date > to))
    )
      return false;
    const author = normalize(item.authorName);
    if (!author && protectedCreators) return false;
    if (creators.length && !creators.includes(author)) return false;
    if (keep.includes(author) || keep.includes(item.id)) return false;
    if (protectedTags && item.unknownText) return false;
    const found = new Set(normalize(item.desc).match(/#[\p{L}\p{N}\p{M}_]+/gu));
    return (
      !keep.some((v) => found.has(v)) &&
      (!tags.length || tags.some((v) => found.has(v)))
    );
  };
}
