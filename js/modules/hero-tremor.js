// VMORDEKAI® · tremor da assinatura no hero (V03).
// Mouse sobre o hero: a marca treme de leve (±1,5 px, ±0,8°, ritmo irregular).
// Mouse sai: ela fica parada na última posição por 1 s e então volta ao lugar.
// No toque (celular), um ciclo curto. Desligado com "reduzir movimento" e durante a abertura.

const ESPERA_MS = 1000;
const VOLTA = "transform .6s cubic-bezier(.2,.75,.2,1)";

export function initHeroTremor() {
  const hero = document.querySelector(".hero");
  const marca = hero?.querySelector(".hero-logo");
  if (!marca || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let raf = 0, solta = 0, toque = 0, proximo = 0;
  const atual = { x: 0, y: 0, r: 0 }, alvo = { x: 0, y: 0, r: 0 };
  const sorteio = a => (Math.random() * 2 - 1) * a;
  const abrindo = () => document.documentElement.classList.contains("vm-abertura");

  const quadro = agora => {
    if (agora > proximo) {
      alvo.x = sorteio(1.5); alvo.y = sorteio(1.2); alvo.r = sorteio(.8);
      proximo = agora + 55 + Math.random() * 80;
    }
    for (const k of ["x", "y", "r"]) atual[k] += (alvo[k] - atual[k]) * .35;
    marca.style.transform = `translate(${atual.x.toFixed(2)}px, ${atual.y.toFixed(2)}px) rotate(${atual.r.toFixed(3)}deg)`;
    raf = requestAnimationFrame(quadro);
  };

  const comecar = () => {
    if (abrindo()) return;
    clearTimeout(solta);
    marca.style.transition = "none";
    if (!raf) raf = requestAnimationFrame(quadro);
  };
  const soltar = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    solta = setTimeout(() => {
      marca.style.transition = VOLTA;
      marca.style.transform = "";
      atual.x = atual.y = atual.r = 0;
    }, ESPERA_MS);
  };

  hero.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") comecar(); });
  hero.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") soltar(); });
  hero.addEventListener("touchstart", () => {
    comecar();
    clearTimeout(toque);
    toque = setTimeout(soltar, 900);
  }, { passive: true });
}
