// VMORDEKAI® · "SIGA-ME!" vira HUD (V03).
// Quando o hero sai da tela, o botão não salta para o canto: depois de uma pausa, ele reaparece
// no centro superior (por onde saiu) e desce devagar até o canto inferior esquerdo, transformando-se
// de botão vermelho em círculo branco com borda e ícone do Instagram no vermelho VMORDEKAI.
// Quando o hero volta, o HUD faz o caminho de volta e se reabre no lugar do botão.

const TAM = 56;          // diâmetro do HUD
const MARGEM = 24;       // distância das bordas da tela
const ATRASO_MS = 450;   // pausa antes de aparecer
const IDA_MS = 1700;     // movimento quase lento
const VOLTA_MS = 900;

const ICONE_INSTAGRAM = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/></svg>`;

export function initSigaHud() {
  const hero = document.querySelector(".hero");
  const botao = hero?.querySelector(".btn-primary");
  if (!botao) return;

  const reduzir = matchMedia("(prefers-reduced-motion: reduce)");
  const hud = document.createElement("a");
  hud.className = "vm-hud vm-siga-hud";
  hud.href = botao.href;
  hud.target = "_blank";
  hud.rel = "noopener noreferrer";
  hud.setAttribute("aria-label", "Siga a VMORDEKAI® no Instagram");
  hud.tabIndex = -1;
  hud.innerHTML = `<span class="vm-siga-hud__texto" aria-hidden="true">${botao.textContent.trim()}</span>${ICONE_INSTAGRAM}<span class="vm-hud-rotulo vm-hud-rotulo--direita" aria-hidden="true">INSTAGRAM</span>`;
  document.body.append(hud);
  const texto = hud.querySelector(".vm-siga-hud__texto");
  const icone = hud.querySelector("svg");

  let estado = "casa", espera = 0;

  const doca = () => ({ x: MARGEM, y: innerHeight - TAM - MARGEM, w: TAM, h: TAM });
  const caixa = r => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  const pousar = g => Object.assign(hud.style, {
    transform: `translate(${g.x}px, ${g.y}px)`, width: `${g.w}px`, height: `${g.h}px`
  });
  const quadro = (g, botaoAparente) => ({
    transform: `translate(${g.x}px, ${g.y}px)`, width: `${g.w}px`, height: `${g.h}px`,
    borderRadius: botaoAparente ? "8px" : `${TAM / 2}px`,
    backgroundColor: botaoAparente ? "rgb(198, 72, 50)" : "rgb(255, 255, 255)"
  });
  const parar = () => hud.getAnimations({ subtree: true }).forEach(a => a.cancel());

  function mover(de, para, indo, duracao) {
    const opcoes = { duration: reduzir.matches ? 1 : duracao, easing: "cubic-bezier(.45, 0, .2, 1)" };
    const anim = hud.animate([quadro(de, indo), quadro(para, !indo)], opcoes);
    texto.animate([{ opacity: indo ? 1 : 0 }, { opacity: indo ? 0 : 1 }],
      { ...opcoes, easing: "linear", ...(indo ? { duration: opcoes.duration * .35 } : { delay: opcoes.duration * .65, duration: opcoes.duration * .35, fill: "backwards" }) });
    icone.animate([{ opacity: indo ? 0 : 1 }, { opacity: indo ? 1 : 0 }],
      { ...opcoes, easing: "linear", ...(indo ? { delay: opcoes.duration * .55, duration: opcoes.duration * .45, fill: "backwards" } : { duration: opcoes.duration * .35 }) });
    return anim.finished;
  }

  function sair() {
    const b = botao.getBoundingClientRect();
    // por onde saiu: centro superior da tela, com o tamanho do botão (ou de onde o HUD estiver)
    const de = estado === "voltando"
      ? caixa(hud.getBoundingClientRect())
      : { x: Math.min(Math.max(b.left, MARGEM), innerWidth - b.width - MARGEM), y: MARGEM, w: b.width, h: b.height };
    parar();
    estado = "indo";
    const para = doca();
    botao.style.visibility = "hidden";
    pousar(para);
    hud.classList.add("is-on");
    mover(de, para, true, IDA_MS).then(() => {
      if (estado !== "indo") return;
      estado = "hud";
      hud.tabIndex = 0;
    }).catch(() => {});
  }

  function voltar() {
    const de = caixa(hud.getBoundingClientRect());   // de onde estiver, mesmo no meio do caminho
    parar();
    estado = "voltando";
    hud.tabIndex = -1;
    const para = caixa(botao.getBoundingClientRect());
    pousar(para);
    mover(de, para, false, VOLTA_MS).then(() => {
      if (estado !== "voltando") return;
      estado = "casa";
      hud.classList.remove("is-on");
      botao.style.visibility = "";
    }).catch(() => {});
  }

  const observar = () => new IntersectionObserver(([e]) => {
    clearTimeout(espera);
    if (!e.isIntersecting && estado === "casa") espera = setTimeout(sair, ATRASO_MS);
    else if (!e.isIntersecting && estado === "voltando") sair();
    else if (e.isIntersecting && (estado === "indo" || estado === "hud")) voltar();
  }).observe(hero);

  addEventListener("resize", () => { if (estado === "hud") pousar(doca()); });

  if (document.documentElement.classList.contains("vm-abertura"))
    document.addEventListener("vm:abertura-fim", observar, { once: true });
  else observar();
}
