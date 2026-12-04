// VMORDEKAI® · abertura do index (V03).
// Roteiro (2,5 s, a cada carregamento):
//   0–0,15 s   tela no cinza do hero
//   0,15–1,35  a assinatura surge por uma frente diagonal (sup. esquerdo → inf. direito, 135°),
//              do transparente ao vermelho sólido; a frente corre paralela ao braço direito do V
//   1,35–1,6   pausa com a marca sólida no centro
//   1,6–2,5    a cortina sobe em curva (como no RETEAR); a marca recua do tamanho de abertura
//              (1,2×) ao do hero e vai ao seu lugar, e o hero por baixo faz zoom out (1,08× → 1×)
// A camada é criada antes da primeira pintura pelo script inline do <head> (classe vm-abertura);
// se este módulo falhar, o próprio script inline libera a página em 6 s.

const CONFIG = Object.freeze({
  duracaoMs: 2500,
  surge: [150, 1350],
  cortina: [1600, 2500],
  esperaFonteMs: 1200,
  escalaMarca: 1.2,      // na abertura a marca é ligeiramente maior que no hero
  escalaHero: 1.08       // o hero entra "de perto" e recua (zoom out) enquanto a cortina sobe
});

const raiz = document.documentElement;
const clamp = v => Math.min(1, Math.max(0, v));
const fase = (t, [a, b]) => clamp((t - a) / (b - a));
const seno = p => .5 - .5 * Math.cos(Math.PI * p);
const suave = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/** cubic-bezier(.7,0,.2,1): a mesma curva da cortina do RETEAR. */
function curvaCortina(p) {
  let x = p;
  const cx = 3 * .7, bx = 3 * (.2 - .7) - cx, ax = 1 - cx - bx;
  for (let i = 0; i < 6; i++) {
    const fx = ((ax * x + bx) * x + cx) * x - p, d = (3 * ax * x + 2 * bx) * x + cx;
    if (Math.abs(d) < 1e-6) break;
    x -= fx / d;
  }
  return ((-2 * x + 3) * x) * x;
}

function encerrar(camada) {
  camada?.remove();
  raiz.classList.remove("vm-abertura", "vm-abertura--montada");
  document.dispatchEvent(new Event("vm:abertura-fim"));
}

export function initAbertura() {
  const heroLogo = document.querySelector(".hero .hero-logo");
  if (!raiz.classList.contains("vm-abertura") || !heroLogo) return encerrar();

  scrollTo(0, 0);

  const camada = document.createElement("div");
  camada.className = "vm-abertura__camada";
  camada.setAttribute("aria-hidden", "true");
  camada.innerHTML = `<div class="vm-abertura__sombra"><div class="vm-abertura__cortina"></div></div>`;
  const cortina = camada.querySelector(".vm-abertura__cortina");

  const marca = heroLogo.cloneNode(true);
  marca.className = "vm-marca vm-abertura__marca";
  marca.removeAttribute("role");
  marca.removeAttribute("aria-label");
  camada.append(marca);
  document.body.append(camada);
  raiz.classList.add("vm-abertura--montada");

  const fonte = document.fonts?.load ? document.fonts.load("1em Vmordekai") : Promise.resolve();
  Promise.race([fonte, new Promise(r => setTimeout(r, CONFIG.esperaFonteMs))])
    .catch(() => {})
    .then(() => rodar(camada, cortina, marca, heroLogo));
}

function rodar(camada, cortina, marca, heroLogo) {
  // destino: caixa de conteúdo da assinatura do hero (sem o respiro vertical)
  const r = heroLogo.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(heroLogo).paddingTop) || 0;
  marca.style.width = `${r.width}px`;
  const h = marca.offsetHeight;
  const destino = { x: r.left, y: r.top + pad };
  const S0 = CONFIG.escalaMarca;

  // o conteúdo da página recua a partir do centro da marca
  const conteudo = document.querySelector("main");
  if (conteudo) {
    const m = conteudo.getBoundingClientRect();
    conteudo.style.transformOrigin = `${destino.x + r.width / 2 - m.left}px ${destino.y + h / 2 - m.top}px`;
    conteudo.style.transform = `scale(${CONFIG.escalaHero})`;
  }

  let inicio = 0;
  const quadro = agora => {
    if (!inicio) inicio = agora;
    const t = agora - inicio;
    const vw = innerWidth, vh = innerHeight;
    const origem = { x: (vw - r.width * S0) / 2, y: (vh - h * S0) / 2 };

    // frente diagonal: preto = visível; atrás da frente a cor já é sólida
    const ps = seno(fase(t, CONFIG.surge));
    if (ps < 1) {
      const f = -5 + 150 * ps;
      const m = `linear-gradient(135deg, #000 ${(f - 40).toFixed(2)}%, transparent ${f.toFixed(2)}%)`;
      marca.style.webkitMaskImage = marca.style.maskImage = m;
    } else {
      marca.style.webkitMaskImage = marca.style.maskImage = "none";
    }

    // cortina em curva + marca indo ao lugar
    const pc = curvaCortina(fase(t, CONFIG.cortina));
    if (pc > 0) {
      const amp = Math.min(.32 * vh, .22 * vw);
      const yb = (vh + amp) * (1 - pc);
      const pts = ["0 0", `${vw}px 0`];
      for (let i = 48; i >= 0; i--) {
        const x = vw * i / 48;
        pts.push(`${x.toFixed(1)}px ${(yb - amp * Math.sin(Math.PI * i / 48)).toFixed(1)}px`);
      }
      cortina.style.clipPath = `polygon(${pts.join(",")})`;
    }
    const pm = suave(fase(t, CONFIG.cortina));
    const s = S0 + (1 - S0) * pm;
    marca.style.transform = `translate(${(origem.x + (destino.x - origem.x) * pm).toFixed(2)}px, ${(origem.y + (destino.y - origem.y) * pm).toFixed(2)}px) scale(${s.toFixed(4)})`;
    if (conteudo) conteudo.style.transform = `scale(${(CONFIG.escalaHero + (1 - CONFIG.escalaHero) * pc).toFixed(4)})`;
    marca.style.visibility = "visible";

    if (t >= CONFIG.duracaoMs) {
      if (conteudo) conteudo.style.transform = conteudo.style.transformOrigin = "";
      return encerrar(camada);
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
