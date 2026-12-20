// Safe arithmetic for quantity fields: "12*10", "(14+2)*8.5", "length*width".
// Recursive-descent parser; never uses eval.

export class FormulaError extends Error {}

type Vars = Record<string, number>;

export function evaluateFormula(src: string, vars: Vars = {}): number {
  const s = src.replace(/\s+/g, "").replace(/[x×]/g, "*").replace(/,/g, "");
  if (!s) throw new FormulaError("Empty formula");
  if (s.length > 200) throw new FormulaError("Formula too long");
  let i = 0;

  const peek = () => s[i];
  const expr = (): number => {
    let v = term();
    while (peek() === "+" || peek() === "-") v = s[i++] === "+" ? v + term() : v - term();
    return v;
  };
  const term = (): number => {
    let v = factor();
    while (peek() === "*" || peek() === "/") {
      const op = s[i++];
      const r = factor();
      if (op === "/" && r === 0) throw new FormulaError("Division by zero");
      v = op === "*" ? v * r : v / r;
    }
    return v;
  };
  const factor = (): number => {
    if (peek() === "-") { i++; return -factor(); }
    if (peek() === "(") {
      i++;
      const v = expr();
      if (s[i++] !== ")") throw new FormulaError("Missing )");
      return v;
    }
    const num = /^\d*\.?\d+/.exec(s.slice(i));
    if (num) { i += num[0].length; return Number(num[0]); }
    const id = /^[a-zA-Z_]\w*/.exec(s.slice(i));
    if (id) {
      i += id[0].length;
      if (!(id[0] in vars)) throw new FormulaError(`Unknown value "${id[0]}"`);
      return vars[id[0]];
    }
    throw new FormulaError(`Unexpected "${peek() ?? "end"}"`);
  };

  const v = expr();
  if (i !== s.length) throw new FormulaError(`Unexpected "${s[i]}"`);
  if (!Number.isFinite(v)) throw new FormulaError("Result is not a number");
  return Math.round(v * 10000) / 10000; // qty precision: 4 decimals
}

/** Lenient version for inputs: returns null instead of throwing. */
export function tryFormula(src: string, vars?: Vars): number | null {
  try { return evaluateFormula(src, vars); } catch { return null; }
}
