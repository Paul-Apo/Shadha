// Handle clear confirmations locally even if the guide would only describe the buttons.
export function confirmsCollection(input: string) {
  const text = input
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0640]/gu, "")
    .replace(/’/g, "'");
  if (
    /[?؟]|\b(?:not|no|never|haven't|hasn't|don't|didn't|can't|won't|yet|if|when|before|will|only|except|missing|still|someone|partly|some|but|half|without|one)\b|(?:^|\s)و?(?:ما|لم|لا|لو|إذا|اذا|لسه|بعدني|باقي|مادفعت|مااستلمت|بس|لكن|نص)(?:\s|$)/u.test(
      text,
    )
  )
    return false;
  const paid = /\b(?:i|we)(?:'ve)?\s+(?:(?:have|already|just|also)\s+)*paid\b|^paid\b/.test(text);
  const collected =
    /\b(?:left with|got|took|collected|picked up|received|have) (?:everything|it all|all (?:of )?(?:my |our |the )?(?:items|products|things|stuff)|(?:my|our|the) (?:items|stuff|order|products)|it|them)\b|\bpicked (?:it|everything|them) up\b|\bpaid and collected[.!،,]*$/.test(
      text,
    );
  return (
    (paid && collected) ||
    (/(?:^|\s)دفع(?:ت|نا)(?:\s|[،,.])/.test(text) &&
      /(?:^|\s)و?(?:استلم|أخذ|اخذ)(?:ت|نا)/.test(text))
  );
}
