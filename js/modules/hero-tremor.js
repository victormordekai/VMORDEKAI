// VMORDEKAI® · reação da assinatura do hero ao mouse (V03.1).
// Mouse sobre a marca: ela amplia suavemente, sem tremer.
// Mouse passa (sai): 1 s depois ela vibra uma única vez, curta e amortecida, e volta ao tamanho.
// No toque (celular): amplia, e 1 s depois vibra e volta. Nada disso roda durante a abertura
// nem com "reduzir movimento" (aí ela só amplia e volta).

const AMPLIA = 1.06;
const ATRASO_MS = 1000;
const VIBRA_MS = 620;

export function initHeroTremor() {
  const marca = document.querySelector(".hero .hero-logo");
  if (!marca) return;
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)");
  const abrindo = () => document.documentElement.classList.contains("vm-abertura");

  let espera = 0, vibracao = null;
  marca.style.transition = "transform .55s cubic-bezier(.2,.75,.2,1)";

  const ampliar = () => {
    if (abrindo()) return;
    clearTimeout(espera);
    vibracao?.cancel();
    marca.style.transform = `scale(${AMPLIA})`;
  };

  const vibrarEVoltar = () => {
    if (reduzir.matches) { marca.style.transform = ""; return; }
    // tremor amortecido em torno da escala ampliada; termina no tamanho normal
    const q = [];
    for (let i = 0; i <= 10; i++) {
      const a = 1 - i / 10;
      const s = AMPLIA + (1 - AMPLIA) * (i / 10);
      const x = i % 2 ? 1.8 * a : -1.8 * a, r = i % 2 ? -.9 * a : .9 * a;
      q.push({ transform: `translate(${(i === 10 ? 0 : x).toFixed(2)}px, 0) rotate(${(i === 10 ? 0 : r).toFixed(2)}deg) scale(${s.toFixed(4)})` });
    }
    marca.style.transition = "none";
    marca.style.transform = "";
    vibracao = marca.animate(q, { duration: VIBRA_MS, easing: "linear" });
    vibracao.finished.then(() => { marca.style.transition = "transform .55s cubic-bezier(.2,.75,.2,1)"; }).catch(() => {});
  };

  const soltar = () => {
    if (abrindo()) return;
    clearTimeout(espera);
    espera = setTimeout(vibrarEVoltar, ATRASO_MS);
  };

  marca.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") ampliar(); });
  marca.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") soltar(); });
  marca.addEventListener("touchstart", () => { ampliar(); soltar(); }, { passive: true });
}
