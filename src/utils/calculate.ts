// Arithmetic parser: extension pages block eval and new Function
export function calculate(input: string): number | null {
  const tokens = input.match(/\d*\.?\d+|\*\*|[-+*/%^()]|\S/g) ?? [];
  let i = 0;
  const peek = () => tokens[i];
  const expression = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '-') v = tokens[i++] === '+' ? v + term() : v - term();
    return v;
  };
  const term = (): number => {
    let v = unary();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = tokens[i++];
      const r = unary();
      v = op === '*' ? v * r : op === '/' ? v / r : v % r;
    }
    return v;
  };
  const unary = (): number => {
    if (peek() === '-') { i++; return -unary(); }
    if (peek() === '+') { i++; return unary(); }
    return power();
  };
  const power = (): number => {
    const base = atom();
    if (peek() === '^' || peek() === '**') { i++; return base ** unary(); }
    return base;
  };
  const atom = (): number => {
    const t = tokens[i++];
    if (t === '(') {
      const v = expression();
      return tokens[i++] === ')' ? v : NaN;
    }
    return t !== undefined && /\d/.test(t) ? Number(t) : NaN;
  };
  const result = expression();
  return i === tokens.length && Number.isFinite(result) ? result : null;
}
