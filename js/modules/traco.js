// VMORDEKAI® · traço de esboço (V03.1).
// Minimalismo contemporâneo com, vez ou outra, um gesto de croqui: um sublinhado à mão
// que se desenha quando o título entra na tela e "ferve" por um instante, como linha de
// animação desenhada quadro a quadro. Depois volta de tempos em tempos, nunca o tempo todo.
//
// Uso: <h2 data-traco>…</h2>  ·  data-traco="duplo" acrescenta um segundo traço mais curto.
// Com "reduzir movimento" o traço aparece pronto e parado.

const SVGNS = "http://www.w3.org/2000/svg";
const REDUZIR = matchMedia("(prefers-reduced-motion: reduce)");
const QUADRO_MS = 110;        // ritmo de "boil" (≈ 9 quadros/s, cara de desenho à mão)

const sorteio = a => (Math.random() * 2 - 1) * a;

/** Linha à mão: pontos a cada ~22 px com pequeno tremor, leve subida no fim e sobra nas pontas. */
function caminho(w, y0, curto = false) {
  const ini = curto ? w * (.18 + Math.random() * .08) : -6 + sorteio(3);
  const fim = curto ? w * (.78 + Math.random() * .1) : w + 6 + sorteio(4);
  const n = Math.max(3, Math.round((fim - ini) / 22));
  const subida = sorteio(1.6);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = ini + (fim - ini) * t + (i && i < n ? sorteio(3) : 0);
    const y = y0 + subida * t + sorteio(1.1);
    d += i ? ` Q${(x - (fim - ini) / n / 2).toFixed(1)} ${(y + sorteio(1.3)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function montar(el) {
  // largura da última linha do texto (títulos com <br> ou quebra natural)
  const faixa = document.createRange();
  faixa.selectNodeContents(el);
  const linhas = [...faixa.getClientRects()].filter(r => r.width > 2);
  if (!linhas.length) return null;
  const ultima = linhas.reduce((a, b) => (b.bottom > a.bottom + 2 ? b : a));
  const doLinha = linhas.filter(r => Math.abs(r.bottom - ultima.bottom) < 3);
  const esq = Math.min(...doLinha.map(r => r.left)), dir = Math.max(...doLinha.map(r => r.right));
  const caixa = el.getBoundingClientRect();
  const w = dir - esq;

  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("class", "vm-traco");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", `-10 0 ${w + 20} 14`);
  Object.assign(svg.style, {
    left: `${esq - caixa.left - 10}px`,
    top: `${ultima.bottom - caixa.top + 2}px`,
    width: `${w + 20}px`
  });
  const tracos = [document.createElementNS(SVGNS, "path")];
  if (el.dataset.traco === "duplo") tracos.push(document.createElementNS(SVGNS, "path"));
  tracos.forEach(p => svg.append(p));
  el.append(svg);
  return { el, svg, w, tracos };
}

function redesenhar(t) {
  t.tracos.forEach((p, i) => p.setAttribute("d", caminho(t.w, i ? 9.5 : 5.5, i > 0)));
}

function ferver(t, quadros) {
  for (let i = 1; i <= quadros; i++) setTimeout(() => redesenhar(t), i * QUADRO_MS);
}

function desenhar(t) {
  redesenhar(t);
  if (REDUZIR.matches) return;
  t.tracos.forEach((p, i) => {
    const L = p.getTotalLength() + 10;
    p.style.strokeDasharray = L;
    p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }],
      { duration: 650 + i * 150, delay: i * 260, easing: "cubic-bezier(.55, .1, .25, 1)", fill: "backwards" });
  });
  ferver(t, 8);
}

export function initTraco(raiz = document) {
  const alvos = [...raiz.querySelectorAll("[data-traco]")];
  if (!alvos.length) return;
  const mapa = new Map();
  const visiveis = new Set();

  const io = new IntersectionObserver(entradas => entradas.forEach(e => {
    let t = mapa.get(e.target);
    if (e.isIntersecting) {
      visiveis.add(e.target);
      if (!t && (t = montar(e.target))) { mapa.set(e.target, t); desenhar(t); }
    } else visiveis.delete(e.target);
  }), { threshold: .6 });
  const iniciar = () => alvos.forEach(el => io.observe(el));
  // no index, espera a abertura terminar para o primeiro traço ser visto sendo desenhado
  if (document.documentElement.classList.contains("vm-abertura"))
    document.addEventListener("vm:abertura-fim", iniciar, { once: true });
  else iniciar();

  // de vez em quando, um dos traços à vista ferve de novo
  if (!REDUZIR.matches) {
    const vez = () => setTimeout(() => {
      const lista = [...visiveis].map(el => mapa.get(el)).filter(Boolean);
      if (lista.length) ferver(lista[Math.floor(Math.random() * lista.length)], 6);
      vez();
    }, 9000 + Math.random() * 7000);
    vez();
  }

  // a largura do texto muda com a tela: remonta o traço
  let pedido = 0;
  addEventListener("resize", () => {
    clearTimeout(pedido);
    pedido = setTimeout(() => mapa.forEach((t, el) => {
      t.svg.remove();
      const novo = montar(el);
      if (novo) { mapa.set(el, novo); redesenhar(novo); }
    }), 200);
  });
}
