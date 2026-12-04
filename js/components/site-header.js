// <vm-header> · navbar comum.
// A página declara apenas os próprios links; logo, botão mobile, animação e HUDs são do componente.
//
//   <vm-header>
//     <a href="#top">INÍCIO</a>
//     <a href="shop.html">SHOP</a>
//   </vm-header>
//
// Atributo opcional `overlay`: o header não reserva altura no fluxo (hero já compensa).
//
// Comportamento (V03):
// · No topo (enquanto a primeira seção da página está na tela) o navbar fica sempre visível.
// · Fora do topo: some ao rolar para baixo, volta ao rolar para cima e some de novo após
//   OCIOSO_MS sem rolagem. Menu aberto, foco de teclado ou mouse sobre o header o mantêm.
// · Com o navbar oculto surgem dois HUDs: menu sanduíche e SHOP (ecobag). O SHOP sai do
//   lugar do link no nav e volta para ele quando o navbar reaparece; vibra de tempos em tempos.
// · 0,7 s depois de o navbar sumir, o símbolo VMORDEKAI (sem o nome) surge suavemente como HUD no canto
//   superior esquerdo; quando o navbar volta, ele vai na hora para o lugar do logo no nav.
// · Todos os HUDs são .vm-hud: hover amplia suave, fica vermelho na hora e mostra o nome em pílula
//   (.vm-hud-rotulo: MENU, SELEÇÃO/CARRINHO, INSTAGRAM). O do símbolo é .hud_vmordekai_nav: nome na
//   fonte própria, sem fundo. 10 s sem interação: HUDs a 60%.
// · Ao passar o mouse, o HUD do SHOP mostra o nome: SELEÇÃO (leva ao Shop) ou, em páginas com carrinho
//   (evento "vm:carrinho"), CARRINHO, com a contagem, abrindo o carrinho.

import { SITE, PAGES, isExternal } from "../config.js";

const OCIOSO_MS = 2500;
const LIMIAR_PX = 4;
const REDUZIR = matchMedia("(prefers-reduced-motion: reduce)");

const ICONE_MENU = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
// Ecobag: corpo reto e duas alças longas em laço.
const ICONE_SACOLA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10.5h14l-.9 9.6a1 1 0 0 1-1 .9H6.9a1 1 0 0 1-1-.9z"/><path d="M8.2 10.5C8.2 4.5 11 3.2 11 10.5M13 10.5c0-7.3 2.8-6 2.8 0"/></svg>`;

const ehShop = a => {
  try { return new URL(a.getAttribute("href"), location.href).pathname.endsWith("/shop.html"); }
  catch { return false; }
};

class SiteHeader extends HTMLElement {
  #header; #nav; #toggle; #hud; #hudShop; #hudMenu; #badge; #linkShop; #hudLogo; #esperaLogo = 0;
  #visivel = true; #ultimoY = 0; #ocioso = 0; #temCarrinho = false; #vibra = 0; #setOpen = () => {};

  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = "true";

    const links = [...this.querySelectorAll(":scope > a")].map(a => {
      if (isExternal(a.getAttribute("href"))) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      return a;
    });

    this.innerHTML = `
      <header class="header">
        <a class="logo-container" href="${PAGES.home}" aria-label="${SITE.name} — início">
          <img src="${SITE.logo}" alt="" width="45" height="45">
          <span class="logo-text">${SITE.name}</span>
        </a>
        <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-menu" aria-label="Abrir menu">☰</button>
        <nav class="nav-menu" id="nav-menu" aria-label="Navegação principal"><ul></ul></nav>
      </header>
      <a class="vm-hud hud_vmordekai_nav" href="${PAGES.home}" aria-label="${SITE.name} — início" tabindex="-1" aria-hidden="true"><img src="${SITE.logo}" alt="" width="44" height="44"><span class="vm-hud-rotulo vm-hud-rotulo--direita" aria-hidden="true">VMORDEKAI</span></a>
      <div class="vm-hud-nav" aria-hidden="true">
        <button type="button" class="vm-hud vm-hud-btn vm-hud-btn--menu" aria-label="Mostrar menu" tabindex="-1">${ICONE_MENU}<span class="vm-hud-rotulo" aria-hidden="true">MENU</span></button>
        <a class="vm-hud vm-hud-btn vm-hud-btn--shop" href="${PAGES.shop}" aria-label="Seleção · Shop" tabindex="-1">${ICONE_SACOLA}<span class="vm-hud-badge" hidden>0</span><span class="vm-hud-rotulo" aria-hidden="true">SELEÇÃO</span></a>
      </div>`;

    const list = this.querySelector("ul");
    links.forEach(a => {
      const li = document.createElement("li");
      li.append(a);
      list.append(li);
    });

    this.#header = this.querySelector(".header");
    this.#nav = this.querySelector(".nav-menu");
    this.#toggle = this.querySelector(".menu-toggle");
    this.#hud = this.querySelector(".vm-hud-nav");
    this.#hudMenu = this.querySelector(".vm-hud-btn--menu");
    this.#hudShop = this.querySelector(".vm-hud-btn--shop");
    this.#badge = this.querySelector(".vm-hud-badge");
    this.#hudLogo = this.querySelector(".hud_vmordekai_nav");
    this.#linkShop = links.find(ehShop) || null;

    this.#bindMenu();
    this.#bindAutoOcultar();
    this.#bindHud();
  }

  disconnectedCallback() { clearTimeout(this.#ocioso); clearTimeout(this.#vibra); clearTimeout(this.#esperaLogo); }

  #bindMenu() {
    const setOpen = open => {
      this.#nav.classList.toggle("is-open", open);
      this.#toggle.setAttribute("aria-expanded", String(open));
      this.#toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
      if (!open) this.#agendarOcioso();
    };
    this.#setOpen = setOpen;
    this.#toggle.addEventListener("click", () => setOpen(!this.#nav.classList.contains("is-open")));
    this.#nav.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
  }

  /* ---------- navbar que some e volta ---------- */

  /** Limite do "topo": fim da primeira seção da página (o hero, quando houver). */
  #limiteTopo() {
    const primeira = document.querySelector(".hero") || document.querySelector("main > :first-child");
    if (!primeira) return innerHeight * .5;
    return Math.max(primeira.getBoundingClientRect().bottom + scrollY - this.#header.offsetHeight, 1);
  }

  #preso() {
    return this.#nav.classList.contains("is-open") || this.#header.matches(":hover, :focus-within");
  }

  #agendarOcioso() {
    clearTimeout(this.#ocioso);
    this.#ocioso = setTimeout(() => {
      if (scrollY >= this.#limiteTopo() && !this.#preso()) this.#mostrar(false);
      else if (scrollY >= this.#limiteTopo()) this.#agendarOcioso();
    }, OCIOSO_MS);
  }

  #bindAutoOcultar() {
    this.#ultimoY = scrollY;
    let pedido = 0;
    const avaliar = () => {
      pedido = 0;
      const y = scrollY, dy = y - this.#ultimoY;
      if (y < this.#limiteTopo()) { this.#mostrar(true); clearTimeout(this.#ocioso); }
      else if (dy < -LIMIAR_PX) { this.#mostrar(true); this.#agendarOcioso(); }
      else if (dy > LIMIAR_PX && !this.#preso()) this.#mostrar(false);
      if (Math.abs(dy) > LIMIAR_PX) this.#ultimoY = y;
    };
    addEventListener("scroll", () => { if (!pedido) pedido = requestAnimationFrame(avaliar); }, { passive: true });
    addEventListener("resize", () => { if (!pedido) pedido = requestAnimationFrame(avaliar); });
    this.#header.addEventListener("focusin", () => this.#mostrar(true));
    this.#header.addEventListener("pointerleave", () => { if (scrollY >= this.#limiteTopo()) this.#agendarOcioso(); });
    avaliar();
  }

  #mostrar(sim) {
    if (sim === this.#visivel) return;
    this.#visivel = sim;
    const origem = this.#origemShop();          // medido antes do header se mover
    this.#header.classList.toggle("is-hidden", !sim);
    this.#hud.classList.toggle("is-on", !sim);
    this.#hud.setAttribute("aria-hidden", String(sim));
    this.#hudMenu.tabIndex = this.#hudShop.tabIndex = sim ? -1 : 0;
    if (!sim) this.#setOpen(false);
    this.#voo(sim, origem);
    this.#logo(sim);
    sim ? clearTimeout(this.#vibra) : this.#agendarVibracao();
  }

  /* ---------- HUDs ---------- */

  /** Centro do link SHOP no nav visível (ou do botão do menu, quando o nav está recolhido no celular). */
  #origemShop() {
    const deslocamento = -this.#header.getBoundingClientRect().top;   // compensa o header em movimento
    for (const el of [this.#linkShop, this.#toggle, this.querySelector(".logo-container")]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && getComputedStyle(el).visibility !== "hidden")
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 + deslocamento };
    }
    return { x: innerWidth - 40, y: 32 };
  }

  /** O HUD do SHOP sai do link e volta para ele. */
  #voo(voltar, origem) {
    if (REDUZIR.matches) return;
    const r = this.#hudShop.getBoundingClientRect();
    const dx = origem.x - (r.left + r.width / 2), dy = origem.y - (r.top + r.height / 2);
    const noNav = { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 0 };
    const noHud = { transform: "none", opacity: 1 };
    this.#hudShop.animate(voltar ? [noHud, noNav] : [noNav, noHud],
      { duration: voltar ? 420 : 620, easing: "cubic-bezier(.2,.75,.2,1)", fill: voltar ? "forwards" : "none" })
      .finished.then(a => voltar && this.#hudShop.getAnimations().forEach(x => x.cancel())).catch(() => {});
    this.#hudMenu.animate([{ transform: "scale(.6)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 360, easing: "ease-out", direction: voltar ? "reverse" : "normal" });
  }

  /** HUD do símbolo: entra 0,7 s depois de o nav sumir; volta na hora para o logo do nav. */
  #logo(navVisivel) {
    clearTimeout(this.#esperaLogo);
    const hud = this.#hudLogo;
    if (!navVisivel) {
      this.#esperaLogo = setTimeout(() => {
        hud.getAnimations().forEach(a => a.cancel());
        hud.classList.add("is-on");
        hud.tabIndex = 0;
        hud.removeAttribute("aria-hidden");
      }, 700);
      return;
    }
    hud.tabIndex = -1;
    hud.setAttribute("aria-hidden", "true");
    if (!hud.classList.contains("is-on")) return;
    // o logo do nav fica oculto até o HUD chegar: é o próprio HUD que assume o lugar
    const logoNav = this.querySelector(".logo-container");
    logoNav.classList.add("is-assumindo");
    const alvo = this.querySelector(".logo-container img").getBoundingClientRect();
    const corr = -this.#header.getBoundingClientRect().top;
    const r = hud.getBoundingClientRect();
    const dx = alvo.left + alvo.width / 2 - (r.left + r.width / 2);
    const dy = alvo.top + alvo.height / 2 + corr - (r.top + r.height / 2);
    const k = alvo.width / r.width;
    const fim = () => {          // some sem esmaecer de volta no canto
      hud.style.transition = "none";
      hud.classList.remove("is-on");
      hud.getAnimations().forEach(a => a.cancel());
      void hud.offsetWidth;
      hud.style.transition = "";
      logoNav.classList.remove("is-assumindo");
      if (!REDUZIR.matches) logoNav.querySelector(".logo-text")
        .animate([{ opacity: 0, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "ease-out" });
    };
    if (REDUZIR.matches) return fim();
    hud.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }],
      { duration: 380, easing: "cubic-bezier(.2,.75,.2,1)", fill: "forwards" }).finished.then(fim).catch(() => {});
  }

  #tremer(forte = false) {
    if (REDUZIR.matches || this.#visivel) return;
    const a = forte ? 9 : 6;
    this.#hudShop.querySelector("svg").animate([
      { transform: "rotate(0)" }, { transform: `rotate(${-a}deg)` }, { transform: `rotate(${a}deg)` },
      { transform: `rotate(${-a * .6}deg)` }, { transform: `rotate(${a * .4}deg)` }, { transform: "rotate(0)" }
    ], { duration: 460, easing: "ease-in-out" });
  }

  #agendarVibracao() {
    clearTimeout(this.#vibra);
    this.#vibra = setTimeout(() => { this.#tremer(); this.#agendarVibracao(); }, 8000 + Math.random() * 4000);
  }

  #bindHud() {
    this.#hudMenu.addEventListener("click", () => {
      this.#mostrar(true);
      if (getComputedStyle(this.#toggle).display !== "none") this.#setOpen(true);
      this.#agendarOcioso();
    });

    // Em páginas com carrinho, o HUD do SHOP abre o carrinho (cart.js trata data-cart-open).
    this.#hudShop.addEventListener("click", e => { if (this.#temCarrinho) e.preventDefault(); });
    document.addEventListener("vm:carrinho", e => {
      const { n, adicionou } = e.detail;
      if (!this.#temCarrinho) {
        this.#temCarrinho = true;
        this.#hudShop.setAttribute("data-cart-open", "");
        this.#hudShop.setAttribute("aria-haspopup", "dialog");
        this.#hudShop.querySelector(".vm-hud-rotulo").textContent = "CARRINHO";   // nesta página o HUD abre o carrinho
      }
      this.#badge.textContent = n;
      this.#badge.hidden = n === 0;
      this.#hudShop.setAttribute("aria-label", `Abrir carrinho (${n} ${n === 1 ? "peça" : "peças"})`);
      if (adicionou) this.#tremer(true);
    });
  }
}

customElements.define("vm-header", SiteHeader);

/* ---------- HUDs ociosos: 10 s sem interação → 60% de opacidade; qualquer gesto devolve ---------- */
{
  const OCIOSO_HUDS_MS = 10000;
  let t = 0;
  const ativo = () => {
    document.documentElement.classList.remove("vm-huds-ociosos");
    clearTimeout(t);
    t = setTimeout(() => document.documentElement.classList.add("vm-huds-ociosos"), OCIOSO_HUDS_MS);
  };
  ["scroll", "pointermove", "pointerdown", "keydown", "touchstart", "wheel"]
    .forEach(ev => addEventListener(ev, ativo, { passive: true }));
  ativo();
}
