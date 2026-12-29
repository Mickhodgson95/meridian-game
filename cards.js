// A wild can stand in for a missing unit. Prefer the higher mixed award.
export function tradeValue(cards) {
  if (cards.length !== 3 || new Set(cards).size !== 3) return 0;
  const types = cards.filter((x) => x < 42).map((x) => x % 3);
  const unique = new Set(types).size;
  if (unique === types.length) return 10;
  return unique === 1 ? 4 + 2 * types[0] : 0;
}

// Enable only cards belonging to a complete set that includes this selection.
export function tradeOptions(hand, selected) {
  const options = new Set(selected);
  const rest = hand.filter((x) => !options.has(x));
  function visit(chosen, start) {
    if (chosen.length === 3) {
      if (tradeValue(chosen)) for (const id of chosen) options.add(id);
      return;
    }
    for (let n = start; n <= rest.length - (3 - chosen.length); n++) {
      visit([...chosen, rest[n]], n + 1);
    }
  }
  visit(selected, 0);
  return options;
}
