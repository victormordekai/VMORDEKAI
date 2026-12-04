// VMORDEKAI® · index.html
// Entrada comum (site.js) + abertura, tremor da marca no hero e HUD do "SIGA-ME!".

import "./site.js";
import { initAbertura } from "./modules/abertura.js";
import { initHeroTremor } from "./modules/hero-tremor.js";
import { initSigaHud } from "./modules/siga-hud.js";

initAbertura();
initHeroTremor();
initSigaHud();
