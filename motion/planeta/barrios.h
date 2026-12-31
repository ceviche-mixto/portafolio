// Los seis barrios del planeta, uno por proyecto, y el muñeco que los recorre. Radio del planeta: 1.
#pragma once
#include "horno.h"

constexpr float SENDA = .33f;  // latitud del camino que rodea el planeta por delante de los barrios

// a: vuelta del anillo en sentido horario (0 arriba). b: hacia la cámara.
inline V3 dirDe(float a, float b) { return {std::cos(b) * std::sin(a), std::cos(b) * std::cos(a), std::sin(b)}; }
inline float radio(float a, float b) {
  V3 d = dirDe(a, b);
  float r = 1 + .026f * ruido3(d * 3.1f, 5) + .012f * ruido3(d * 7.3f, 9);
  float llano = std::max(suave(.13f, .05f, std::fabs(b - SENDA)), suave(.34f, .2f, std::fabs(b + .06f)) * .85f);
  r = mezcla(r, 1.f, llano);
  // cráteres de la cara que mira a la cámara
  static const float k[][3] = {{.35f, .98f, .16f}, {2.2f, .86f, .13f}, {3.6f, 1.02f, .2f}, {5.1f, .84f, .12f}, {1.3f, .74f, .07f}, {4.4f, .7f, .06f}, {2.9f, .68f, .06f}, {5.9f, .72f, .07f}};
  for (auto& c : k) { float l = largo(d - dirDe(c[0], c[1])) / c[2]; if (l < 1.5f) r += c[2] * (.17f * std::exp(-(l - 1) * (l - 1) * 22) - .2f * suave(1.f, .3f, l)); }
  return r;
}

struct Taller {
  std::vector<Pieza> ps;
  std::vector<Foco> focos;
  std::vector<Halo> halos;
  std::vector<std::pair<std::string, M4>> marcos;  // sitios con nombre: la web pone encima lo que haga falta
  Obra fijo[7];
  int barrio = 6;
  float a0() const { return barrio < 6 ? barrio * PI / 3 : 0; }
  Obra& o() { return fijo[barrio]; }
  Obra& en(float a, float b, float giro = 0, float s = 1, float sube = 0) { a += a0(); return o().mete(girZ(-a) * girX(b) * mover(0, radio(a, b) + sube, 0) * girY(giro) * escala(s)); }
  void saca() { o().saca(); }
  void foco(V3 p, float r, V3 c, float halo = 0) {
    V3 q = ::en(o().m, p);
    focos.push_back({q, r, c});
    if (halo > 0) halos.push_back({q, halo, c, barrio});
  }
  // Pieza que se mueve en la web. Hay que rellenar su Obra antes de crear otra.
  Obra& viva(const char* n, const M4& local, bool tapa = true, int padre = -1) {
    Pieza p;
    p.n = n; p.pivote = padre < 0 ? o().m * local : local; p.padre = padre; p.barrio = barrio; p.viva = true; p.proyecta = tapa;
    ps.push_back(p);
    return ps.back().o;
  }
  int ultima() const { return int(ps.size()) - 1; }
  void marco(const char* n, const M4& local) { marcos.push_back({n, o().m * local}); }
  // Pieza sin sitio propio: la web la repite cuantas veces quiera.
  Obra& molde(const std::string& n) {
    Pieza p;
    p.n = n; p.barrio = barrio; p.viva = p.molde = true; p.proyecta = false;
    ps.push_back(p);
    return ps.back().o;
  }
};

// ---- Piezas sueltas ---------------------------------------------------------------------------------------
inline void cara(Obra& o, V3 a, V3 b, V3 c, V3 d) { V3 n = unir(cruz(b - a, c - a)); u32 k = o.pon(a, n); o.pon(b, n); o.pon(c, n); o.pon(d, n); o.cuad(k, k + 1, k + 2, k + 3); }
inline void piramide(Obra& o, V3 c, float w, float d, float h, float w1 = 0, float d1 = 0) {  // base centrada en c
  V3 p[4] = {{-w / 2, 0, d / 2}, {w / 2, 0, d / 2}, {w / 2, 0, -d / 2}, {-w / 2, 0, -d / 2}}, q[4] = {{-w1 / 2, h, d1 / 2}, {w1 / 2, h, d1 / 2}, {w1 / 2, h, -d1 / 2}, {-w1 / 2, h, -d1 / 2}};
  for (int i = 0; i < 4; i++) { int j = (i + 1) % 4; if (w1 > 0) cara(o, c + p[i], c + p[j], c + q[j], c + q[i]); else { V3 a = c + p[i], b = c + p[j], e = c + V3{0, h, 0}, n = unir(cruz(b - a, e - a)); u32 k = o.pon(a, n); o.pon(b, n); o.pon(e, n); o.tri(k, k + 1, k + 2); } }
  if (w1 > 0) cara(o, c + q[0], c + q[1], c + q[2], c + q[3]);
}
// Cinta con grosor: papel, película o camino. p: puntos; n: cara de arriba.
inline void cinta(Obra& o, const std::vector<V3>& p, const std::vector<V3>& n, float w, float g) {
  int k = int(p.size());
  std::vector<V3> l(k);
  for (int i = 0; i < k; i++) l[i] = unir(cruz(n[i], p[std::min(i + 1, k - 1)] - p[std::max(i - 1, 0)])) * (w / 2);
  for (int s = 0; s < 4; s++) {  // arriba, abajo y dos cantos
    u32 b = u32(o.v.size());
    for (int i = 0; i < k; i++) {
      V3 h = n[i] * (g / 2), A = p[i] + l[i], B = p[i] - l[i], N = s == 0 ? n[i] : s == 1 ? -n[i] : s == 2 ? unir(l[i]) : -unir(l[i]);
      V3 x = s == 0 ? A + h : s == 1 ? B - h : s == 2 ? A - h : B + h, y = s == 0 ? B + h : s == 1 ? A - h : s == 2 ? A + h : B - h;
      o.pon(x, N); o.pon(y, N);
    }
    for (int i = 0; i + 1 < k; i++) { u32 a = b + 2 * i; o.cuad(a, a + 1, a + 3, a + 2); }
  }
}
inline void losa(Obra& o, V3 c, float r, float g, int n = 24) { o.mete(mover(c) * girX(PI / 2)).cilindro({0, -g / 2, 0}, r, r, g, std::min(.004f, g / 3), n).saca(); }  // disco que mira a +Z
inline void ventana(Obra& o, V3 c, float w, float h, u32 marco, u32 luz = 0xffa850, u8 k = 58) {
  o.pinta(marco, PLASTICO, 140).caja(c, {w + .014f, h + .014f, .012f});
  o.pinta(luz, LUZ, 60, k).caja(c + V3{0, 0, .004f}, {w, h, .010f});
  o.pinta(marco, PLASTICO, 140).caja(c + V3{0, 0, .009f}, {.005f, h, .006f}).caja(c + V3{0, 0, .009f}, {w, .005f, .006f});
}
inline void farola(Taller& t, float a, float b, float h = .17f, V3 luz = {1.f, .52f, .24f}, float k = .016f) {
  Obra& o = t.en(a, b, 0);
  o.pinta(0x37305c, METAL, 90).cilindro({0, -.02f, 0}, .014f, .009f, .035f, .003f, 10).cilindro({0, 0, 0}, .0055f, .0045f, h, 0, 8);
  o.pinta(0x37305c, METAL, 90).cilindro({0, h + .018f, 0}, .021f, .004f, .013f, .002f, 10).cilindro({0, h - .012f, 0}, .008f, .013f, .008f, .001f, 10);
  o.pinta(0xffd49a, LUZ, 60, 110).esfera({0, h + .007f, 0}, V3(.0145f), 12);
  t.foco({0, h + .002f, 0}, .016f, luz * k, .085f);
  t.saca();
}
inline void arbol(Taller& t, float a, float b, int tipo, float s, u32 c) {
  Obra& o = t.en(a, b, a * 9, s);
  o.pinta(0x6a4a5c, MADERA, 200).cilindro({0, -.03f, 0}, .016f, .010f, .11f, .002f, 8);
  Dado d{u32(a * 997 + b * 313 + 50)};
  if (tipo == 0) for (int i = 0; i < 3; i++) o.pinta(tono(c, .86f + i * .12f), TELA, 200).mete(mover(0, .055f + i * .058f, 0)).torno({{0, 0}, {.078f - i * .018f, 0}, {.082f - i * .018f, .007f}, {.016f, .092f}, {0, .098f}}, 14, 50).saca();
  else if (tipo == 1) {
    o.pinta(c, TELA, 210).esfera({0, .145f, 0}, V3{.072f, .066f, .072f}, 16);
    for (int i = 0; i < 5; i++) { float g = TAU * i / 5 + d(); o.pinta(tono(c, .88f + .24f * d()), TELA, 210).esfera({std::cos(g) * .047f, .12f + .055f * d(), std::sin(g) * .047f}, V3(.034f + .014f * d()), 12); }
  } else if (tipo == 2) o.pinta(c, TELA, 210).mete(mover(0, .03f, 0)).torno({{0, 0}, {.026f, .006f}, {.04f, .06f}, {.034f, .14f}, {.016f, .225f}, {0, .26f}}, 12, 70).saca();
  else { for (int i = 0; i < 8; i++) { float g = TAU * i / 8, q = .056f * (i % 2 ? 1.f : .62f); o.pinta(tono(c, .9f + .22f * d()), TELA, 220).esfera({std::cos(g) * q, .125f + .04f * d() + (i % 2 ? 0 : .034f), std::sin(g) * q}, V3{.043f, .034f, .043f}, 12); } }
  t.saca();
}
inline void roca(Taller& t, float a, float b, float s, u32 c = 0x6e62a8) {
  Obra& o = t.en(a, b, a * 5, s);
  Dado d{u32(a * 771 + b * 129 + 9)};
  for (int i = 0; i < 3; i++) o.pinta(tono(c, .85f + .3f * d()), PIEDRA, 210).esfera({d.entre(-.03f, .03f), .004f, d.entre(-.03f, .03f)}, {d.entre(.02f, .042f), d.entre(.016f, .034f), d.entre(.02f, .04f)}, 8);
  t.saca();
}
inline void cristal(Taller& t, float a, float b, float s, u32 c) {
  Obra& o = t.en(a, b, a * 7, s);
  Dado d{u32(a * 577 + b * 911 + 3)};
  for (int i = 0; i < 5; i++) {
    float h = i ? d.entre(.03f, .075f) : .11f, r = i ? .010f : .017f;
    o.pinta(c, LUZ, 40, u8(i ? 16 : 24)).mete(mover(i ? d.entre(-.03f, .03f) : 0, -.01f, i ? d.entre(-.03f, .03f) : 0) * girZ(d.entre(-.45f, .45f) * (i ? 1 : .3f)) * girX(d.entre(-.4f, .4f) * (i ? 1 : .3f))).torno({{0, 0}, {r * .8f, 0}, {r, h * .7f}, {0, h}}, 5, 8).saca();
  }
  V3 l = lineal(c);
  t.foco({0, .07f, .03f}, .02f, l * .008f, .1f);
  t.saca();
}
inline void mata(Taller& t, float a, float b, float s, u32 c) {
  Obra& o = t.en(a, b, a * 3, s);
  for (int i = 0; i < 4; i++) o.pinta(tono(c, .85f + .1f * i), TELA, 220).esfera({std::cos(i * 1.7f) * .02f, .008f, std::sin(i * 1.7f) * .02f}, V3{.022f, .018f, .022f}, 8);
  t.saca();
}
// Esfera de reloj que mira a +Z. Las agujas van sueltas: en la web marcan la hora de quien visita.
inline void reloj(Taller& t, V3 c, float r, u32 marco, const char* h, const char* m) {
  Obra& o = t.o();
  o.pinta(marco, METAL, 80); losa(o, c, r * 1.16f, .016f, 28);
  o.pinta(0xffdca0, LUZ, 60, 56); losa(o, c + V3{0, 0, .004f}, r, .014f, 28);
  for (int i = 0; i < 12; i++) o.pinta(0x2a2348, PLASTICO, 150).mete(mover(c + V3{0, 0, .0115f}) * girZ(i * TAU / 12)).caja({0, r * .8f, 0}, {i % 3 ? r * .05f : r * .09f, i % 3 ? r * .14f : r * .22f, .003f}).saca();
  t.foco(c + V3{0, 0, .09f}, .03f, V3{1, .72f, .42f} * .006f, r * 2.1f);
  M4 p = mover(c + V3{0, 0, .0145f});
  t.viva(h, p, false).pinta(0x2a2348, PLASTICO, 130).caja({0, r * .2f, 0}, {r * .11f, r * .56f, .004f});
  Obra& q = t.viva(m, p * mover(0, 0, .004f), false);
  q.pinta(0x2a2348, PLASTICO, 130).caja({0, r * .3f, 0}, {r * .07f, r * .82f, .004f});
  q.pinta(0xff7a4a, PLASTICO, 100); losa(q, {0, 0, .002f}, r * .09f, .005f, 12);
}

// ---- 1. GRADEO: la universidad ------------------------------------------------------------------------------
inline void gradeo(Taller& t) {
  const u32 cal = 0xf3ecff, piedra = 0xc4b5f2, teja = 0x7d63ea, oro = 0xffc35e;
  Obra& o = t.en(.02f, -.15f);
  o.pinta(piedra, PIEDRA, 215).caja({0, -.02f, 0}, {.60f, .11f, .30f}, .008f, 1);
  for (int i = 0; i < 3; i++) o.caja({0, .028f - i * .013f, .165f + i * .022f}, {.22f + i * .03f, .014f, .05f});
  for (int s : {-1, 1}) {
    o.pinta(cal, YESO, 200).caja({s * .185f, .125f, -.01f}, {.22f, .19f, .22f}, .006f, 1);
    o.pinta(piedra, PIEDRA, 200).caja({s * .185f, .222f, -.01f}, {.236f, .014f, .236f});
    o.pinta(teja, TELA, 170); piramide(o, {s * .185f, .228f, -.01f}, .25f, .25f, .07f, .13f, .02f);
    for (int x = 0; x < 3; x++) for (int y = 0; y < 2; y++) ventana(o, {s * .185f + (x - 1) * .064f, .083f + y * .084f, .101f}, .030f, .046f, 0xffffff, (x + y + s) % 4 ? 0xffa850 : 0xffbd78, u8((x * 2 + y + s) % 5 ? 58 : 12));
  }
  o.pinta(cal, YESO, 200).caja({0, .14f, .0f}, {.17f, .24f, .24f}, .006f, 1);
  o.pinta(piedra, PIEDRA, 200).caja({0, .042f, .15f}, {.2f, .016f, .09f}).caja({0, .222f, .15f}, {.21f, .018f, .09f});
  for (int i = 0; i < 4; i++) o.pinta(0xffffff, YESO, 180).cilindro({(i - 1.5f) * .054f, .048f, .172f}, .0125f, .0105f, .166f, .003f, 14);
  o.pinta(cal, YESO, 200).mete(mover(0, .231f, .15f)).extruye({{-.112f, 0}, {.112f, 0}, {0, .062f}}, .084f, .004f).saca();
  o.pinta(oro, METAL, 80); losa(o, {0, .253f, .194f}, .016f, .008f, 16);
  o.pinta(0xffb765, LUZ, 60, 58).mete(mover(0, .05f, .122f)).extruye({{-.028f, 0}, {.028f, 0}, {.028f, .085f}, {.018f, .108f}, {0, .118f}, {-.018f, .108f}, {-.028f, .085f}}, .012f).saca();
  // torre
  o.pinta(cal, YESO, 200).caja({0, .40f, -.03f}, {.145f, .32f, .145f}, .006f, 1);
  for (int s : {-1, 1}) o.pinta(piedra, PIEDRA, 200).caja({s * .067f, .40f, .038f}, {.02f, .32f, .02f});
  o.caja({0, .36f, -.03f}, {.165f, .014f, .165f}).caja({0, .565f, -.03f}, {.18f, .022f, .18f}, .004f, 1);
  for (int i = 0; i < 2; i++) ventana(o, {0, .297f + i * .0f, .044f}, .026f, .052f, 0xffffff);
  reloj(t, {0, .462f, .046f}, .053f, oro, "gradeo-hora", "gradeo-minuto");
  // birrete gigante: salta al llegar
  {
    Obra& b = t.viva("birrete", mover(0, .576f, -.03f) * girZ(-.05f));
    b.pinta(0x3b2c86, TELA, 190).mete(mover(0, 0, 0)).torno({{0, 0}, {.074f, 0}, {.078f, .05f}, {0, .056f}}, 24, 50).saca();
    b.pinta(0x4a38a4, TELA, 180).mete(mover(0, .062f, 0) * girY(PI / 4)).caja({0, 0, 0}, {.21f, .014f, .21f}, .004f, 1).saca();
    b.pinta(oro, METAL, 80).esfera({0, .072f, 0}, {.012f, .006f, .012f}, 12);
    b.pinta(oro, CUERDA, 160).tubo(std::vector<V3>{{0, .073f, 0}, {.06f, .076f, .05f}, {.098f, .07f, .072f}, {.108f, .045f, .078f}, {.109f, .008f, .079f}}, [](float) { return .0036f; }, 6);
    b.cilindro({.109f, -.034f, .079f}, .011f, .006f, .044f, .002f, 10);
  }
  t.foco({0, .09f, .24f}, .03f, V3{1, .55f, .26f} * .012f);
  for (int s : {-1, 1}) t.foco({s * .185f, .12f, .17f}, .04f, V3{1, .55f, .28f} * .008f);
  t.saca();
  // pila de libros
  {
    Obra& l = t.en(-.435f, .05f, .5f);
    const u32 c[5] = {0xff9a76, 0x72e2cc, 0xffd27a, 0xb89cff, 0xff8fb0};
    float y = -.01f;
    for (int i = 0; i < 5; i++) {
      float g = .026f + .006f * (i % 2), w = .17f - i * .011f, d = .12f - i * .006f;
      l.mete(mover(azarS(i, 4) * .008f, y + g / 2, 0) * girY(azarS(i, 2) * .35f));
      l.pinta(c[i], TELA, 170).caja({0, g / 2 - .003f, 0}, {w, .006f, d}).caja({0, -g / 2 + .003f, 0}, {w, .006f, d}).caja({-w / 2 + .003f, 0, 0}, {.006f, g, d});
      l.pinta(0xfff6e4, MATE, 220).caja({.003f, 0, 0}, {w - .012f, g - .01f, d - .012f});
      l.saca();
      y += g;
    }
    l.pinta(0xff5a4e, PLASTICO, 60).esfera({.01f, y + .024f, 0}, {.027f, .025f, .027f}, 16);
    l.pinta(0x5d3a2a, MADERA, 200).tubo(std::vector<V3>{{.01f, y + .045f, 0}, {.013f, y + .062f, 0}}, [](float) { return .0025f; }, 5);
    l.pinta(0x7ed08a, TELA, 180).esfera({.024f, y + .06f, 0}, {.013f, .004f, .008f}, 8);
    t.saca();
  }
  // lápices que crecen como árboles
  auto lapiz = [&](float a, float b, float h, u32 c, float in) {
    Obra& l = t.en(a, b);
    l.mete(girZ(in));
    auto hex = [&](float r0, float r1, float y0, float y1) { for (int i = 0; i < 6; i++) { float g = TAU * i / 6, k = TAU * (i + 1) / 6; cara(l, {std::cos(k) * r0, y0, std::sin(k) * r0}, {std::cos(g) * r0, y0, std::sin(g) * r0}, {std::cos(g) * r1, y1, std::sin(g) * r1}, {std::cos(k) * r1, y1, std::sin(k) * r1}); } };
    for (int i = 0; i < 6; i++) { l.pinta(i % 2 ? c : tono(c, .86f), PLASTICO, 70); float g = TAU * i / 6, k = TAU * (i + 1) / 6, r = .023f; cara(l, {std::cos(k) * r, -.04f, std::sin(k) * r}, {std::cos(g) * r, -.04f, std::sin(g) * r}, {std::cos(g) * r, h, std::sin(g) * r}, {std::cos(k) * r, h, std::sin(k) * r}); }
    l.pinta(0xf0cb98, MADERA, 200); hex(.023f, .008f, h, h + .045f);
    l.pinta(0x2c2540, PLASTICO, 120); hex(.008f, .0006f, h + .045f, h + .068f);
    l.saca();
    t.saca();
  };
  lapiz(.40f, -.12f, .27f, 0xffc94a, -.06f);
  lapiz(.475f, -.03f, .18f, 0xff8f6b, .08f);
  lapiz(.36f, -.02f, .13f, 0x72e2cc, .05f);
  // tablero de horarios sin cruces
  {
    Obra& h = t.en(.33f, .13f, -.25f);
    for (int s : {-1, 1}) h.pinta(0x5b4a9c, MADERA, 190).caja({s * .075f, .05f, 0}, {.011f, .16f, .011f});
    h.pinta(0x2b2358, PLASTICO, 120).caja({0, .13f, .004f}, {.2f, .135f, .014f}, .005f, 1);
    t.marco("horario", mover(0, .13f, .012f));
    t.foco({0, .13f, .08f}, .04f, V3{.8f, .5f, .7f} * .004f);
    t.saca();
  }
  farola(t, -.36f, .20f); farola(t, .20f, .19f);
  arbol(t, -.50f, -.14f, 1, 1.15f, 0x8f6ff0); arbol(t, -.32f, -.26f, 0, 1.3f, 0x5a49c4); arbol(t, .30f, -.32f, 0, 1.2f, 0x6b56d6); arbol(t, .52f, .12f, 3, .8f, 0xff9fb8);
  mata(t, -.14f, .16f, 1, 0x8f7bf0); mata(t, .12f, .17f, .8f, 0xa58cff);
}

// ---- 2. OneCtrl: la tienda ------------------------------------------------------------------------------------
inline void onectrl(Taller& t) {
  const u32 pared = 0xeaf4ff, azul = 0x2f7fe0, cian = 0x5ecfff;
  Obra& o = t.en(-.07f, -.14f, .06f);
  o.pinta(0xa9c4e6, PIEDRA, 210).caja({0, -.02f, .02f}, {.50f, .09f, .34f}, .008f, 1);
  o.pinta(pared, YESO, 200).caja({0, .155f, -.02f}, {.42f, .27f, .24f}, .008f, 1);
  o.pinta(azul, PLASTICO, 130).caja({0, .04f, -.02f}, {.428f, .04f, .248f}, .004f, 1);
  o.pinta(0xcfe2f7, YESO, 200).caja({0, .30f, -.02f}, {.45f, .03f, .27f}, .006f, 1);
  // escaparate con estantes
  o.pinta(0x16345e, PLASTICO, 120).caja({-.07f, .115f, .1f}, {.24f, .125f, .014f});
  o.pinta(0xffb45e, LUZ, 60, 52).caja({-.07f, .115f, .102f}, {.224f, .11f, .014f});
  for (int e = 0; e < 2; e++) {
    o.pinta(0x7a4a34, MADERA, 170).caja({-.07f, .072f + e * .05f, .112f}, {.224f, .005f, .012f});
    for (int i = 0; i < 8; i++) { const u32 c[4] = {0xe8542f, 0x2f7fe0, 0x3aa87c, 0x7a4bd0}; float h = .02f + .014f * azar(i, e, 8); o.pinta(c[(i * 3 + e) % 4], PLASTICO, 120).caja({-.163f + i * .0265f, .0745f + e * .05f + h / 2, .113f}, {.017f, h, .012f}); }
  }
  // puerta
  o.pinta(0x16345e, PLASTICO, 120).caja({.125f, .105f, .102f}, {.092f, .16f, .014f});
  o.pinta(0x9fe4ff, LUZ, 60, 34).caja({.125f, .108f, .105f}, {.074f, .138f, .014f});
  o.pinta(0xffffff, METAL, 60).caja({.151f, .1f, .115f}, {.005f, .05f, .008f});
  // toldo a rayas
  for (int i = 0; i < 10; i++) {
    float x0 = -.225f + i * .045f;
    o.pinta(i % 2 ? 0xffffff : cian, TELA, 180);
    std::vector<V3> p, n;
    for (int k = 0; k <= 5; k++) { float q = k / 5.f; p.push_back({x0 + .0225f, .245f - .062f * q * q - .012f * q, .1f + .105f * q}); n.push_back(unir(V3{0, 1, .3f + q})); }
    cinta(o, p, n, .045f, .006f);
    o.mete(mover(x0 + .0225f, .171f, .205f) * girX(PI / 2)).cilindro({0, -.003f, 0}, .0225f, .0225f, .006f, 0, 12).saca();
  }
  // rótulo: un código de barras que se lee solo
  o.pinta(0x173a6e, PLASTICO, 110).caja({0, .355f, .06f}, {.33f, .085f, .024f}, .006f, 1);
  { float x = -.145f; for (int i = 0; x < .14f; i++) { float w = .004f + .009f * azar(i, 3); o.pinta(0xdff6ff, LUZ, 60, 56).caja({x + w / 2, .355f, .074f}, {w, .056f, .005f}); x += w + .005f + .007f * azar(i, 5); } }
  t.foco({0, .355f, .16f}, .05f, V3{.42f, .78f, 1} * .011f, .24f);
  { Obra& l = t.viva("lector", mover(0, .355f, .08f), false); l.pinta(0xff5a4a, LUZ, 60, 120).caja({0, 0, 0}, {.004f, .07f, .004f}); }
  // azotea: depósito y cajas
  o.pinta(0x86a9d6, METAL, 110).cilindro({-.13f, .312f, -.07f}, .042f, .042f, .075f, .006f, 18).cilindro({-.13f, .387f, -.07f}, .045f, .004f, .02f, .001f, 18);
  t.foco({-.07f, .1f, .19f}, .05f, V3{1, .62f, .34f} * .014f); t.foco({.125f, .1f, .18f}, .03f, V3{.5f, .85f, 1} * .008f);
  t.saca();
  // terminal de venta y recibo que se vuelve camino
  {
    Obra& p = t.en(.30f, .02f, -.35f);
    p.pinta(0x223a66, PLASTICO, 90).caja({0, .015f, 0}, {.17f, .05f, .13f}, .008f, 1);
    p.mete(mover(0, .05f, 0) * girX(-.42f));
    p.pinta(0xf5f9ff, PLASTICO, 80).caja({0, .085f, 0}, {.15f, .2f, .036f}, .010f, 2);
    p.pinta(0x0c2347, PLASTICO, 50).caja({0, .125f, .017f}, {.126f, .084f, .008f}, .003f, 1);
    p.pinta(cian, LUZ, 50, 40).caja({0, .125f, .0205f}, {.114f, .072f, .004f});
    p.pinta(0xffffff, LUZ, 50, 70).caja({-.02f, .143f, .0235f}, {.056f, .007f, .003f}).caja({-.012f, .129f, .0235f}, {.072f, .007f, .003f}).pinta(0xffba94, LUZ, 50, 80).caja({.022f, .107f, .0235f}, {.05f, .015f, .003f});
    for (int f = 0; f < 3; f++) for (int k = 0; k < 4; k++) p.pinta(k == 3 ? (f == 2 ? 0x3cc48a : 0xffb35e) : 0xa9c2e6, PLASTICO, 110).caja({(k - 1.5f) * .031f, .065f - f * .023f, .02f}, {.024f, .017f, .010f}, .003f, 1);
    p.saca();
    t.foco({0, .16f, .13f}, .04f, V3{.36f, .75f, 1} * .008f, .16f);
    t.saca();
    // El papel sale por arriba, cae por delante y rodea el barrio pegado al suelo.
    float g = t.a0();
    std::vector<V3> q, n;
    M4 b = girZ(-g - .30f) * girX(.02f) * mover(0, radio(g + .30f, .02f), 0) * girY(-.35f);
    // Tramo de papel que mira a la cámara: ahí la web imprime cada venta.
    t.marcos.push_back({"recibo", b * mover(0, .2f, .063f) * girX(-.367f)});
    V3 sale[6] = {{0, .215f, -.075f}, {0, .275f, -.075f}, {0, .305f, -.03f}, {0, .285f, .03f}, {0, .2f, .085f}, {0, .09f, .105f}};
    for (auto& s : sale) q.push_back(en(b, s));
    for (int i = 0; i <= 26; i++) { float k = i / 26.f, a = g + mezcla(.27f, -.44f, suave(k) * .5f + k * .5f), c = mezcla(.135f, .19f, std::sin(k * PI)) + .012f * std::sin(k * 14); q.push_back(dirDe(a, c) * (radio(a, c) + .010f + .016f * std::max(0.f, 1 - k * 9) + (i > 23 ? .03f * (i - 23) * (i - 23) * .3f : 0))); }
    Forma fx, fy;
    std::vector<V3> f;
    for (size_t i = 0; i + 1 < q.size(); i++) for (int k = 0; k < 4; k++) {
      auto P = [&](int j) { return q[size_t(std::max(0, std::min(int(q.size()) - 1, j)))]; };
      V3 A = P(int(i) - 1), B = P(int(i)), C = P(int(i) + 1), D = P(int(i) + 2);
      float x = k / 4.f, x2 = x * x, x3 = x2 * x;
      f.push_back(A * (-.5f * x3 + x2 - .5f * x) + B * (1.5f * x3 - 2.5f * x2 + 1) + C * (-1.5f * x3 + 2 * x2 + .5f * x) + D * (.5f * x3 - .5f * x2));
    }
    V3 lado = dirEn(b, {1, 0, 0});
    for (size_t i = 0; i < f.size(); i++) {
      V3 d = unir(f[std::min(i + 1, f.size() - 1)] - f[i ? i - 1 : 0]);
      V3 l = i < 26 ? lado : unir(cruz(d, unir(f[i])));
      n.push_back(unir(cruz(l, d)) * (i < 26 ? 1.f : 1.f));
      if (punto(n.back(), i < 14 ? V3(en(b, {0, 1, 1}) - en(b, {0, 0, 0})) : unir(f[i])) < 0) n.back() = -n.back();
    }
    Obra& r = t.o();
    r.pinta(0xfffaf0, MATE, 220); cinta(r, f, n, .098f, .004f);
    for (size_t i = 30; i + 3 < f.size(); i += 3) {
      float w = i % 4 ? .052f : .03f;
      V3 d = unir(f[i + 1] - f[i - 1]), l = unir(cruz(n[i], d));
      r.pinta(i % 5 ? 0x8f9dc4 : 0xe0673c, MATE, 220).mete(ejes(l, n[i], cruz(l, n[i]), f[i] + n[i] * .0025f)).caja({(.07f - w) * -.5f, 0, 0}, {w, .003f, .006f}).saca();
    }
  }
  // cajas de inventario
  {
    t.en(-.285f, .06f, .3f);
    auto caja = [&](const char* n, V3 p, float s, float g) { Obra& c = t.viva(n, mover(p) * girY(g)); c.pinta(0xd9a066, MADERA, 210).caja({0, s / 2, 0}, {s, s, s}, .004f, 1).pinta(0xf6dcae, PLASTICO, 140).caja({0, s / 2, 0}, {s * .2f, s + .003f, s + .003f}).pinta(0x7a4d2c, MATE, 200).caja({s * .27f, s * .27f, s / 2}, {s * .24f, s * .16f, .003f}); };
    caja("caja0", {-.05f, -.01f, 0}, .095f, .1f); caja("caja1", {.055f, -.01f, .02f}, .085f, -.2f); caja("caja2", {-.01f, .084f, 0}, .08f, .5f); caja("caja3", {.07f, -.01f, .1f}, .06f, .7f);
    t.saca();
  }
  // mancuerna del gimnasio
  {
    t.en(-.15f, .20f, .5f, 1, .032f);
    Obra& m = t.viva("mancuerna", M4());
    m.pinta(0xc9d6ee, METAL, 70).mete(girZ(PI / 2)).cilindro({0, -.07f, 0}, .008f, .008f, .14f, .001f, 12).saca();
    for (int s : {-1, 1}) for (int k = 0; k < 2; k++) m.pinta(k ? azul : 0x1d3158, PLASTICO, 100).mete(mover(s * (.05f + k * .018f), 0, 0) * girZ(PI / 2)).cilindro({0, -.008f, 0}, k ? .027f : .036f, k ? .027f : .036f, .016f, .003f, 16).saca();
    t.saca();
  }
  // hamburguesa del restaurante, que gira en su poste
  {
    Obra& h = t.en(.175f, -.22f);
    h.pinta(0x4a5f8e, METAL, 90).cilindro({0, -.02f, 0}, .010f, .008f, .38f, .002f, 10);
    Obra& b = t.viva("burger", mover(0, .385f, 0));
    b.pinta(0xe8a04e, TELA, 190).mete(mover(0, .034f, 0)).torno({{.0f, 0}, {.064f, 0}, {.071f, .012f}, {.062f, .036f}, {.036f, .054f}, {0, .06f}}, 24, 60).saca();
    b.pinta(0x86d466, TELA, 180).torno({{0, .022f}, {.074f, .024f}, {.078f, .029f}, {.07f, .034f}, {0, .034f}}, 24, 50);
    b.pinta(0xffc23f, PLASTICO, 110).mete(girY(.6f)).caja({0, .019f, 0}, {.116f, .007f, .116f}, .002f, 1).saca();
    b.pinta(0x6e3424, TELA, 210).cilindro({0, -.006f, 0}, .067f, .067f, .022f, .006f, 24);
    b.pinta(0xe8a04e, TELA, 190).cilindro({0, -.030f, 0}, .058f, .066f, .024f, .008f, 24);
    for (int i = 0; i < 14; i++) { float g = i * 2.4f, r = .012f + .036f * std::sqrt(i / 14.f); b.pinta(0xfff0cf, MATE, 200).esfera({std::cos(g) * r, .093f - r * r * 9, std::sin(g) * r}, {.0042f, .0026f, .0034f}, 6); }
    t.foco({0, .37f, .1f}, .04f, V3{1, .6f, .3f} * .005f);
    t.saca();
  }
  farola(t, -.40f, .16f); farola(t, .44f, .15f);
  arbol(t, .46f, -.12f, 1, 1.2f, 0x3f9fd0); arbol(t, .38f, -.29f, 0, 1.4f, 0x2c74c0); arbol(t, -.40f, -.20f, 0, 1.2f, 0x2c74c0); arbol(t, -.52f, .10f, 3, .8f, 0x8fe0ff);
  mata(t, .05f, .10f, .8f, 0x4fa8e0);
}

// ---- 3. Super Motion Studio: el rodaje -------------------------------------------------------------------------
inline void studio(Taller& t) {
  const u32 negro = 0x262036, naranja = 0xff8d55, crema = 0xfff1df;
  // claqueta gigante
  {
    Obra& c = t.en(-.13f, -.13f, .12f);
    c.mete(mover(0, -.02f, 0) * girX(-.10f));
    c.pinta(negro, PLASTICO, 120).caja({0, .17f, 0}, {.42f, .32f, .034f}, .010f, 2);
    c.pinta(crema, PLASTICO, 150);
    c.caja({0, .235f, .0185f}, {.38f, .005f, .003f}).caja({0, .165f, .0185f}, {.38f, .005f, .003f}).caja({-.055f, .2f, .0185f}, {.005f, .07f, .003f}).caja({.075f, .2f, .0185f}, {.005f, .07f, .003f});
    c.pinta(0xffba94, LUZ, 60, 50).mete(mover(0, .085f, .019f)).extruye({{-.032f, -.042f}, {.044f, 0}, {-.032f, .042f}}, .012f, .003f).saca();
    for (int i = 0; i < 3; i++) c.pinta(i == 1 ? 0xffc77d : 0xcbb7ff, LUZ, 60, 34).caja({-.125f + i * .13f - (i == 2 ? .0f : 0), .2f, .019f}, {.07f - .02f * (i == 1), .013f, .004f});
    for (int i = 0; i < 3; i++) c.pinta(0x8f83b4, PLASTICO, 150).caja({-.155f + .03f * i, .275f, .0185f}, {.018f, .008f, .003f});
    auto tira = [&](Obra& o, float y) {
      o.pinta(crema, PLASTICO, 140).caja({.21f, y, 0}, {.42f, .052f, .036f}, .006f, 1);
      o.pinta(negro, PLASTICO, 130);
      for (int i = 0; i < 5; i++) { float x = .035f + i * .085f; o.mete(mover(x, y, .0f)).extruye({{-.012f, -.026f}, {.026f, -.026f}, {.052f, .026f}, {.014f, .026f}}, .0385f).saca(); }
    };
    c.mete(mover(-.21f, .356f, 0)); tira(c, 0); c.saca();
    Obra& k = t.viva("claqueta", mover(-.205f, .384f, 0));
    tira(k, .027f);
    k.pinta(0xc9c2dc, METAL, 70); losa(k, {.012f, .012f, .02f}, .012f, .012f, 14);
    c.saca();
    t.foco({0, .1f, .16f}, .05f, V3{1, .56f, .34f} * .010f);
    t.saca();
  }
  // cámara de cine con bobinas
  {
    Obra& c = t.en(.27f, -.10f, -.42f);
    c.pinta(0x4a3f66, METAL, 90);
    for (int i = 0; i < 3; i++) { float g = TAU * i / 3 + .5f; c.capsula({0, .2f, 0}, {std::cos(g) * .09f, -.02f, std::sin(g) * .09f}, .008f, .006f, 8); }
    c.pinta(negro, PLASTICO, 110).cilindro({0, .19f, 0}, .026f, .03f, .025f, .004f, 14);
    t.halos.push_back({en(c.m, V3{.036f, .335f, .06f}), .05f, {.05f, .008f, .006f}, t.barrio});
    Obra& k = t.viva("camara", mover(0, .2f, 0));
    k.pinta(naranja, PLASTICO, 95).caja({0, .07f, -.01f}, {.095f, .105f, .19f}, .012f, 2);
    k.pinta(0x7a3a2c, PLASTICO, 110).caja({0, .07f, -.01f}, {.099f, .02f, .194f}, .004f, 1);
    k.mete(mover(0, .07f, .085f) * girX(PI / 2)).pinta(negro, PLASTICO, 70).torno({{0, 0}, {.03f, 0}, {.032f, .04f}, {.044f, .075f}, {.046f, .095f}, {.036f, .095f}, {.03f, .07f}, {0, .068f}}, 20, 40).saca();
    k.pinta(0x9fd8ff, LUZ, 20, 38); losa(k, {0, .07f, .158f}, .029f, .006f, 20);
    k.pinta(0xff4a3d, LUZ, 40, 130).esfera({.036f, .135f, .06f}, V3(.007f), 8);
    k.pinta(negro, PLASTICO, 110).caja({0, .13f, -.02f}, {.02f, .03f, .13f}, .004f, 1);
    const int cuerpo = t.ultima();
    const char* n[2] = {"bobina1", "bobina2"};
    for (int i = 0; i < 2; i++) {
      Obra& b = t.viva(n[i], mover(0, .195f + .012f * i, .045f - i * .135f) * girY(PI / 2), true, cuerpo);
      float r = i ? .070f : .062f;
      b.pinta(0xe9dffc, METAL, 80);
      for (float z : {-.013f, .013f}) {
        std::vector<V3> a; for (int k = 0; k <= 28; k++) a.push_back({std::cos(TAU * k / 28) * r, std::sin(TAU * k / 28) * r, z});
        b.tubo(a, [](float) { return .0045f; }, 6, false);
        for (int k = 0; k < 5; k++) b.mete(mover(0, 0, z) * girZ(TAU * k / 5)).caja({r * .5f, 0, 0}, {r, .015f, .004f}).saca();
        losa(b, {0, 0, z}, .019f, .007f, 14);
      }
      b.pinta(0x3a2a35, PLASTICO, 70); losa(b, {0, 0, 0}, r * .72f, .02f, 24);
    }
    t.foco({0, .27f, .2f}, .02f, V3{.5f, .75f, 1} * .006f, .12f);
    t.saca();
  }
  // foco de estudio
  {
    Obra& f = t.en(-.46f, -.16f, .5f);
    f.pinta(0x4a3f66, METAL, 90).cilindro({0, -.02f, 0}, .008f, .006f, .36f, .001f, 8);
    for (int i = 0; i < 3; i++) { float g = TAU * i / 3; f.capsula({0, .06f, 0}, {std::cos(g) * .05f, -.012f, std::sin(g) * .05f}, .005f, .004f, 8); }
    f.mete(mover(0, .355f, 0) * girY(.35f) * girX(.45f));
    f.pinta(negro, PLASTICO, 100).mete(mover(0, 0, -.045f) * girX(PI / 2)).torno({{0, 0}, {.028f, .004f}, {.04f, .03f}, {.044f, .085f}, {.04f, .085f}, {0, .075f}}, 18, 40).saca();
    f.pinta(0xffdfae, LUZ, 40, 150); losa(f, {0, 0, .032f}, .037f, .006f, 18);
    f.pinta(negro, PLASTICO, 100);
    for (int i = 0; i < 4; i++) f.mete(girZ(i * PI / 2) * mover(0, .044f, .04f) * girX(.5f)).caja({0, .018f, .012f}, {.066f, .036f, .003f}).saca();
    t.foco({0, 0, .09f}, .03f, V3{1, .68f, .4f} * .020f, .20f);
    f.saca();
    t.saca();
  }
  // silla de dirección
  {
    Obra& s = t.en(.02f, .17f, .5f, .9f);
    s.pinta(0xb9774a, MADERA, 180);
    for (int q : {-1, 1}) { s.capsula({q * .04f, 0, .03f}, {q * -.04f, .062f, .03f}, .004f, .004f, 6).capsula({q * .04f, 0, -.03f}, {q * -.04f, .062f, -.03f}, .004f, .004f, 6).caja({q * .044f, .085f, 0}, {.008f, .007f, .075f}).caja({q * .044f, .1f, -.032f}, {.007f, .09f, .007f}); }
    s.pinta(0x2f2747, TELA, 200).caja({0, .063f, 0}, {.086f, .007f, .066f}).pinta(naranja, TELA, 190).caja({0, .13f, -.034f}, {.086f, .034f, .005f});
    t.saca();
  }
  // cinta de película: sube desde la cámara y rodea el barrio
  {
    float g = t.a0();
    std::vector<V3> f, n;
    for (int i = 0; i <= 84; i++) {
      float k = i / 84.f, a = g + mezcla(.45f, -.47f, k), b = .15f + .045f * std::sin(k * 9 + 1), h = .012f + .075f * std::pow(std::max(0.f, std::sin(k * PI * 3 - .3f)), 2.f) * suave(0, .1f, k) * suave(1, .9f, k);
      f.push_back(dirDe(a, b) * (radio(a, b) + h));
    }
    for (size_t i = 0; i < f.size(); i++) { V3 d = unir(f[std::min(i + 1, f.size() - 1)] - f[i ? i - 1 : 0]), l = unir(cruz(d, unir(f[i]))); n.push_back(unir(cruz(l, d))); }
    Obra& c = t.o();
    c.pinta(0x2b2340, PLASTICO, 70); cinta(c, f, n, .076f, .004f);
    for (size_t i = 1; i + 1 < f.size(); i++) {
      V3 d = unir(f[i + 1] - f[i - 1]), l = unir(cruz(n[i], d));
      c.mete(ejes(l, n[i], cruz(l, n[i]), f[i]));
      c.pinta(crema, PLASTICO, 150);
      for (int q : {-1, 1}) c.caja({q * .031f, 0, 0}, {.007f, .0052f, .0058f});
      if (i % 4 == 2) { const u32 v[4] = {0xffa475, 0xbaa2ff, 0xffd27a, 0x72e2cc}; c.pinta(v[i / 4 % 4], LUZ, 90, 20).caja({0, 0, 0}, {.044f, .0056f, .034f}); }
      c.saca();
    }
  }
  // cajas de material y trípode
  { Obra& b = t.en(.47f, .02f, .4f); b.pinta(0x3a3052, PLASTICO, 120).caja({0, .03f, 0}, {.13f, .075f, .08f}, .006f, 1).pinta(0xd9d2ea, METAL, 80).caja({0, .03f, 0}, {.134f, .006f, .084f}).caja({-.045f, .03f, .041f}, {.014f, .02f, .006f}).caja({.045f, .03f, .041f}, {.014f, .02f, .006f}).pinta(naranja, PLASTICO, 120).caja({.01f, .09f, 0}, {.09f, .045f, .06f}, .005f, 1); t.saca(); }
  farola(t, .30f, .19f, .16f); farola(t, -.34f, .17f, .16f);
  arbol(t, .44f, -.24f, 1, 1.25f, 0xe0705a); arbol(t, -.30f, -.30f, 0, 1.4f, 0xb24a5e); arbol(t, .10f, -.33f, 0, 1.3f, 0xc7584f); arbol(t, .52f, .14f, 3, .8f, 0xffc48a);
  mata(t, .16f, .10f, .9f, 0xe77d58); roca(t, -.5f, .08f, 1, 0xa85a5a);
}

// ---- 4. Estudio A21: la casa ----------------------------------------------------------------------------------
inline void a21(Taller& t) {
  const u32 blanco = 0xfffaf2, piedra = 0xd8c6a6, madera = 0xb4713f, marco = 0x3b322e;
  Obra& o = t.en(-.06f, -.12f, .10f);
  o.pinta(piedra, PIEDRA, 210).caja({0, -.02f, .02f}, {.66f, .09f, .42f}, .006f, 1);
  o.pinta(0xefe2c9, PIEDRA, 200).caja({-.02f, .029f, .10f}, {.58f, .010f, .22f});
  // piscina
  o.pinta(blanco, PIEDRA, 180).caja({-.19f, .031f, .125f}, {.23f, .014f, .125f}, .003f, 1);
  o.pinta(0x3fd6da, LUZ, 20, 38).caja({-.19f, .034f, .125f}, {.205f, .012f, .1f});
  t.foco({-.19f, .06f, .125f}, .06f, V3{.18f, .78f, .8f} * .010f, .2f);
  // planta baja acristalada
  o.pinta(0xe9d9bd, YESO, 200).caja({.03f, .105f, -.06f}, {.36f, .14f, .2f});
  o.pinta(0xff9f45, LUZ, 40, 52).caja({.0f, .102f, .041f}, {.26f, .118f, .008f});
  for (int i = 0; i < 6; i++) o.pinta(marco, METAL, 110).caja({-.13f + i * .052f, .102f, .046f}, {.005f, .122f, .009f});
  o.pinta(0x8a5a3a, MADERA, 190).caja({-.06f, .062f, .0465f}, {.07f, .035f, .003f}).pinta(0xe06a4a, TELA, 200).caja({.055f, .058f, .0465f}, {.055f, .026f, .003f}).pinta(0x5f8a5a, TELA, 200).esfera({.105f, .075f, .047f}, {.012f, .02f, .003f}, 8);
  o.pinta(0x6b4330, PIEDRA, 210).caja({.185f, .1f, .0f}, {.03f, .15f, .15f});
  // volumen superior en voladizo
  o.pinta(blanco, YESO, 190).caja({-.045f, .262f, -.025f}, {.52f, .012f, .27f}).caja({-.045f, .182f, -.025f}, {.52f, .014f, .27f});
  o.caja({-.298f, .222f, -.025f}, {.014f, .08f, .27f}).caja({.208f, .222f, -.025f}, {.014f, .08f, .27f}).caja({-.045f, .222f, -.15f}, {.52f, .08f, .012f});
  o.pinta(0xffa552, LUZ, 40, 56).caja({-.12f, .222f, .065f}, {.33f, .068f, .008f});
  for (int i = 0; i < 5; i++) o.pinta(marco, METAL, 110).caja({-.285f + i * .083f, .222f, .070f}, {.005f, .07f, .007f});
  for (int i = 0; i < 15; i++) o.pinta(i % 3 ? madera : tono(madera, 1.12f), MADERA, 190).caja({.056f + i * .0102f, .222f, .083f}, {.0062f, .072f, .018f});
  o.pinta(0xf2e6d2, YESO, 200).caja({.1f, .292f, -.07f}, {.17f, .05f, .13f}).pinta(blanco, YESO, 190).caja({.1f, .32f, -.07f}, {.19f, .010f, .15f});
  o.pinta(0xffa552, LUZ, 40, 50).caja({.1f, .293f, -.003f}, {.12f, .024f, .006f});
  // pilares, escalera y barandilla
  o.pinta(marco, METAL, 110).cilindro({-.27f, .03f, .075f}, .0055f, .0055f, .148f, 0, 8).cilindro({-.27f, .03f, -.12f}, .0055f, .0055f, .148f, 0, 8);
  for (int i = 0; i < 6; i++) o.pinta(blanco, PIEDRA, 190).caja({.235f + .0f * i, .04f + i * .0245f, .10f - i * .034f}, {.055f, .008f, .034f});
  t.foco({0, .1f, .13f}, .06f, V3{1, .62f, .32f} * .016f); t.foco({-.12f, .222f, .14f}, .06f, V3{1, .66f, .38f} * .010f);
  // jardineras
  for (int i = 0; i < 2; i++) { o.pinta(0x6b4330, PIEDRA, 210).caja({.10f + i * .1f, .045f, .185f}, {.07f, .03f, .035f}, .003f, 1); for (int k = 0; k < 4; k++) o.pinta(k % 2 ? 0x6f9a5e : 0x89b56b, TELA, 220).esfera({.078f + i * .1f + k * .015f, .068f, .185f}, V3{.012f, .014f + .004f * (k % 2), .012f}, 8); }
  t.saca();
  // compás gigante que dibuja sobre el terreno
  {
    Obra& c = t.en(.42f, -.06f);
    c.pinta(0xffe2b0, LUZ, 120, 26);
    { std::vector<V3> p; for (int i = 0; i <= 40; i++) { float g = TAU * i / 40, r = .135f; V3 q = {std::cos(g) * r, 0, std::sin(g) * r}; q.y = std::sqrt(std::max(0.f, 1 - r * r)) - 1 + .006f; p.push_back(q); } c.tubo(p, [](float) { return .0028f; }, 5, false); }
    Obra& k = t.viva("compas", M4());
    V3 cima = {.045f, .46f, 0};
    k.pinta(0xe9c57c, METAL, 70).capsula({0, .02f, 0}, cima, .0075f, .013f, 12).capsula({.135f, .055f, 0}, cima, .0075f, .013f, 12);
    k.pinta(0xf4f0ff, METAL, 60).capsula({0, -.02f, 0}, {.004f, .03f, 0}, .0012f, .005f, 8);
    k.pinta(0x3a3350, PLASTICO, 100).mete(mover(cima) * girX(PI / 2)).cilindro({0, -.02f, 0}, .024f, .024f, .04f, .006f, 20).saca().cilindro({cima.x, cima.y + .015f, 0}, .008f, .007f, .05f, .002f, 10);
    k.pinta(0xe06a4a, PLASTICO, 90).capsula({.137f, .015f, 0}, {.118f, .13f, 0}, .010f, .010f, 8).pinta(0x2c2540, PLASTICO, 120).capsula({.1385f, -.004f, 0}, {.1375f, .012f, 0}, .0015f, .008f, 8);
    k.pinta(0xe9c57c, METAL, 70).capsula({.022f, .23f, 0}, {.092f, .235f, 0}, .004f, .004f, 8);
    t.saca();
  }
  // plano enrollado
  { Obra& p = t.en(.17f, .175f, .7f); p.pinta(0x3f6fd0, MATE, 210).caja({0, .004f, 0}, {.15f, .004f, .1f}); for (int i = 0; i < 6; i++) p.pinta(0xdfeaff, MATE, 200).caja({-.06f + i * .024f, .0065f, 0}, {.0015f, .001f, .085f}); for (int i = 0; i < 4; i++) p.caja({0, .0065f, -.034f + i * .023f}, {.135f, .001f, .0015f}); p.pinta(0xeaf1ff, MATE, 200).mete(mover(.08f, .012f, 0) * girX(PI / 2)).cilindro({0, -.052f, 0}, .012f, .012f, .104f, .002f, 14).saca(); t.saca(); }
  for (int i = 0; i < 4; i++) arbol(t, -.44f + i * .035f - (i > 1 ? 0 : 0), -.22f - .03f * (i % 2), 2, 1.25f + .25f * (i % 2), 0x5d8a62);
  arbol(t, .13f, -.33f, 1, 1.3f, 0xb5a24e); arbol(t, .50f, .02f, 1, 1, 0xd9b45a); arbol(t, -.52f, .08f, 3, .85f, 0xf2cf8e); arbol(t, .28f, -.30f, 2, 1.3f, 0x4f7d5a);
  farola(t, -.31f, .19f, .13f); farola(t, .36f, .19f, .13f);
  mata(t, .05f, .17f, 1, 0x9aae62); roca(t, .44f, .17f, 1, 0xcbb48c);
}

// ---- 5. LONDRES: el Big Ben con audífonos ------------------------------------------------------------------------
inline void londres(Taller& t) {
  const u32 arena = 0xe9cc97, oro = 0xffc961, menta = 0x72e2cc, pizarra = 0x35506a;
  Obra& o = t.en(.03f, -.12f, 0, .87f);
  o.pinta(0xa9cfc6, PIEDRA, 210).caja({0, -.02f, .0f}, {.40f, .08f, .30f}, .006f, 1);
  o.pinta(arena, PIEDRA, 200).caja({0, .05f, 0}, {.20f, .08f, .20f}, .004f, 1).caja({0, .27f, 0}, {.15f, .40f, .15f});
  for (int q = 0; q < 4; q++) {  // nervaduras y ventanas largas en las cuatro caras
    o.mete(girY(q * PI / 2));
    for (int i = 0; i < 4; i++) o.pinta(tono(arena, 1.1f), PIEDRA, 200).caja({(i - 1.5f) * .044f, .28f, .077f}, {.010f, .38f, .012f});
    for (int i = 0; i < 3; i++) for (int k = 0; k < 4; k++) o.pinta(q == 0 && (i * 2 + k) % 4 != 1 ? 0xffa850 : 0x7a5f3c, LUZ, 60, q == 0 ? 34 : 14).caja({(i - 1) * .044f, .135f + k * .088f, .0755f}, {.014f, .05f, .004f});
    for (int k = 0; k < 4; k++) o.pinta(tono(arena, .92f), PIEDRA, 200).caja({0, .095f + k * .088f, .078f}, {.156f, .008f, .01f});
    o.saca();
  }
  o.pinta(tono(arena, 1.08f), PIEDRA, 200).caja({0, .477f, 0}, {.185f, .02f, .185f}, .003f, 1).caja({0, .555f, 0}, {.17f, .14f, .17f}).caja({0, .632f, 0}, {.19f, .018f, .19f}, .003f, 1);
  o.pinta(oro, METAL, 80).caja({0, .489f, 0}, {.189f, .005f, .189f}).caja({0, .623f, 0}, {.194f, .005f, .194f});
  reloj(t, {0, .556f, .088f}, .058f, oro, "londres-hora", "londres-minuto");
  o.pinta(pizarra, PIEDRA, 150); piramide(o, {0, .641f, 0}, .18f, .18f, .055f, .1f, .1f);
  o.pinta(arena, PIEDRA, 200).caja({0, .715f, 0}, {.095f, .04f, .095f});
  for (int q = 0; q < 4; q++) o.mete(girY(q * PI / 2)).pinta(0xffb060, LUZ, 60, 70).caja({-.022f, .715f, .048f}, {.02f, .026f, .003f}).caja({.022f, .715f, .048f}, {.02f, .026f, .003f}).saca();
  o.pinta(pizarra, PIEDRA, 150); piramide(o, {0, .735f, 0}, .108f, .108f, .13f);
  o.pinta(oro, METAL, 70).cilindro({0, .855f, 0}, .004f, .002f, .05f, 0, 6).esfera({0, .872f, 0}, V3(.008f), 10);
  // audífonos
  {
    Obra& o = t.viva("audifonos", M4());
    std::vector<V3> p;
    for (int i = 0; i <= 30; i++) { float g = PI * i / 30; p.push_back({std::cos(g) * .142f, .575f + std::sin(g) * .185f, .012f}); }
    o.pinta(0x2c2745, PLASTICO, 85).tubo(p, [](float k) { return .0125f + .004f * std::sin(k * PI); }, 10);
    std::vector<V3> q; for (int i = 6; i <= 24; i++) { float g = PI * i / 30; q.push_back({std::cos(g) * .129f, .575f + std::sin(g) * .170f, .012f}); }
    o.pinta(menta, TELA, 190).tubo(q, [](float) { return .0115f; }, 8);
    for (int s : {-1, 1}) {
      o.mete(mover(s * .122f, .555f, .012f) * girZ(-s * PI / 2));
      o.pinta(0x3d3760, TELA, 200).torno({{0, -.028f}, {.052f, -.028f}, {.06f, -.018f}, {.06f, -.006f}, {.05f, 0}, {0, 0}}, 24, 60);
      o.pinta(menta, PLASTICO, 70).torno({{.05f, 0}, {.056f, .006f}, {.054f, .022f}, {.04f, .032f}, {0, .034f}}, 24, 60);
      o.pinta(0xffffff, LUZ, 60, 50).torno({{.026f, .0335f}, {.031f, .0355f}, {.036f, .033f}}, 24, 60);
      o.saca();
    }
  }
  t.foco({0, .08f, .22f}, .05f, V3{.4f, 1, .84f} * .010f); t.foco({0, .28f, .20f}, .05f, V3{1, .66f, .36f} * .005f);
  t.saca();
  // cabina roja
  {
    Obra& c = t.en(-.31f, .05f, .28f, 1.12f);
    const u32 rojo = 0xe8362f;
    c.pinta(0x7d1c22, PLASTICO, 110).caja({0, -.004f, 0}, {.098f, .032f, .098f}, .003f, 1);
    c.pinta(0xffb35c, LUZ, 50, 48).caja({0, .09f, 0}, {.076f, .15f, .076f});
    c.pinta(rojo, PLASTICO, 80);
    for (int x : {-1, 1}) for (int z : {-1, 1}) c.caja({x * .039f, .095f, z * .039f}, {.012f, .17f, .012f});
    for (int q = 0; q < 4; q++) { c.mete(girY(q * PI / 2)); for (int i = 0; i < 6; i++) c.caja({0, .022f + i * .029f, .039f}, {.07f, i ? .004f : .02f, .006f}); for (int i = 0; i < 2; i++) c.caja({(i - .5f) * .024f, .095f, .039f}, {.004f, .15f, .006f}); c.caja({0, .176f, .036f}, {.09f, .02f, .016f}); c.pinta(0xfff4e0, LUZ, 60, 40).caja({0, .176f, .0445f}, {.056f, .011f, .002f}).pinta(rojo, PLASTICO, 80); c.saca(); }
    c.caja({0, .19f, 0}, {.092f, .012f, .092f}, .003f, 1).mete(mover(0, .195f, 0)).torno({{0, 0}, {.044f, 0}, {.04f, .010f}, {.022f, .02f}, {0, .023f}}, 18, 60).saca();
    t.foco({0, .09f, .09f}, .04f, V3{1, .5f, .3f} * .011f, .17f);
    t.saca();
  }
  // ecualizador: la ciudad que se mueve con la voz
  for (int i = 0; i < 11; i++) {
    float a = -.40f + i * .083f;
    if (i > 3 && i < 7) continue;
    t.en(a, -.25f - .03f * (i % 2));
    char n[8]; std::snprintf(n, sizeof n, "eq%d", i);
    Obra& b = t.viva(n, mover(0, -.03f, 0));
    u32 c = mixHex(0x4fd6c0, 0xb59cff, i / 10.f);
    b.pinta(tono(c, .55f), PLASTICO, 110).caja({0, .5f, 0}, {.058f, 1, .05f});
    for (int k = 0; k < 9; k++) b.pinta(k > 6 ? 0xffb08a : c, LUZ, 60, 40).caja({0, .09f + k * .102f, .0255f}, {.046f, .07f, .003f});
    t.saca();
  }
  // micrófono
  {
    Obra& m = t.en(.29f, .05f, -.3f);
    m.pinta(0x2c2745, METAL, 90).cilindro({0, -.01f, 0}, .045f, .04f, .02f, .004f, 20).cilindro({0, 0, 0}, .007f, .007f, .15f, 0, 8);
    m.mete(mover(0, .15f, 0) * girX(.35f));
    m.pinta(0x3d3760, PLASTICO, 90).cilindro({0, -.012f, 0}, .018f, .036f, .035f, .003f, 20);
    m.pinta(0xe3f7f1, METAL, 60).mete(mover(0, .02f, 0)).torno({{0, 0}, {.038f, .002f}, {.042f, .012f}, {.042f, .055f}, {.034f, .080f}, {.016f, .094f}, {0, .097f}}, 24, 60).saca();
    for (int i = 0; i < 5; i++) m.pinta(0x7f9a9c, METAL, 100).mete(mover(0, .034f + i * .012f, 0)).torno({{.0425f, 0}, {.0445f, .002f}, {.0425f, .004f}}, 24, 60).saca();
    m.pinta(menta, LUZ, 60, 60).mete(mover(0, .016f, 0)).torno({{.041f, 0}, {.0435f, .003f}, {.041f, .006f}}, 24, 60).saca();
    t.foco({0, .02f, .08f}, .03f, V3{.35f, 1, .85f} * .004f);
    m.saca();
    t.saca();
  }
  farola(t, -.40f, .19f, .15f); farola(t, .17f, .18f, .15f); farola(t, .47f, .08f, .15f);
  arbol(t, -.47f, .02f, 1, 1.15f, 0x35a390); arbol(t, .44f, -.06f, 0, 1.2f, 0x2f8f8a); arbol(t, -.41f, .15f, 3, .75f, 0x9df0dc);
  mata(t, .1f, .16f, .9f, 0x4bbfa8); mata(t, -.36f, .12f, .8f, 0x4bbfa8);
}

// ---- 6. ceviCHESS: el tablero --------------------------------------------------------------------------------------
inline void pieza(Obra& o, int cual, V3 p, float s, u32 c) {  // 0 peón, 1 torre, 2 alfil, 3 rey, 4 dama, 5 caballo
  o.mete(mover(p) * escala(s));
  o.pinta(c, PLASTICO, 70);
  Forma pie = {{0, 0}, {.34f, 0}, {.36f, .06f}, {.33f, .13f}, {.24f, .19f}};
  auto con = [&](Forma f) { Forma r = pie; r.insert(r.end(), f.begin(), f.end()); o.torno(r, 18, 55); };
  if (cual == 0) con({{.14f, .3f}, {.11f, .55f}, {.2f, .6f}, {.2f, .64f}, {.12f, .67f}, {.2f, .76f}, {.21f, .85f}, {.16f, .97f}, {0, 1.03f}});
  if (cual == 1) { con({{.19f, .3f}, {.17f, .8f}, {.27f, .88f}, {.28f, 1.05f}, {.19f, 1.05f}, {.19f, .98f}, {0, .98f}}); for (int i = 0; i < 6; i++) o.mete(girY(i * TAU / 6)).caja({0, 1.09f, .235f}, {.13f, .12f, .09f}).saca(); }
  if (cual == 2) { con({{.15f, .32f}, {.11f, .8f}, {.2f, .86f}, {.12f, .92f}, {.19f, 1.08f}, {.15f, 1.27f}, {.04f, 1.4f}, {0, 1.42f}}); o.esfera({0, 1.45f, 0}, V3(.05f), 10); }
  if (cual == 3) { con({{.17f, .35f}, {.12f, 1.05f}, {.24f, 1.12f}, {.24f, 1.17f}, {.14f, 1.2f}, {.22f, 1.5f}, {.1f, 1.56f}, {0, 1.57f}}); o.pinta(0xffcc6a, METAL, 70).caja({0, 1.71f, 0}, {.07f, .28f, .06f}, .015f, 1).caja({0, 1.73f, 0}, {.2f, .07f, .06f}, .015f, 1); }
  if (cual == 4) { con({{.17f, .35f}, {.12f, .98f}, {.23f, 1.05f}, {.23f, 1.1f}, {.13f, 1.13f}, {.23f, 1.42f}, {.12f, 1.36f}, {0, 1.42f}}); o.pinta(0xffcc6a, METAL, 70); for (int i = 0; i < 8; i++) o.esfera({std::cos(TAU * i / 8) * .22f, 1.44f, std::sin(TAU * i / 8) * .22f}, V3(.04f), 8); o.esfera({0, 1.46f, 0}, V3(.065f), 10); }
  if (cual == 5) {
    con({{.24f, .26f}, {0, .28f}});
    Forma f = cerrada({{-.22f, .2f}, {.24f, .2f}, {.23f, .5f}, {.13f, .72f}, {.21f, .78f}, {.36f, .7f}, {.43f, .8f}, {.36f, .98f}, {.2f, 1.18f}, {.12f, 1.36f}, {.03f, 1.23f}, {-.16f, 1.08f}, {-.27f, .8f}, {-.27f, .5f}}, 3);
    o.extruye(f, .22f, .05f);
    o.pinta(tono(c, .7f), PLASTICO, 90);
    for (int s : {-1, 1}) o.esfera({.15f, 1.0f, s * .11f}, V3(.032f), 8);
  }
  o.saca();
}
inline void cevichess(Taller& t) {
  const u32 claro = 0xfff0f8, oscuro = 0x7c4fb0, base = 0x4b2d72, blanca = 0xfff6ec, negra = 0x3c2560;
  constexpr float w = .056f;  // lado de la casilla
  Obra& o = t.en(-.06f, -.05f, .10f);
  o.pinta(base, MADERA, 130).caja({0, -.036f, 0}, {.53f, .157f, .53f}, .012f, 1);
  o.pinta(0xffcc8a, METAL, 90).caja({0, .043f, 0}, {.470f, .004f, .470f});
  // columna 0 = a, fila 0 = la octava, al fondo; a1 es oscura
  for (int x = 0; x < 8; x++) for (int z = 0; z < 8; z++) o.pinta((x + z) % 2 ? oscuro : claro, PLASTICO, 60).caja({(x - 3.5f) * w, .044f, (z - 3.5f) * w}, {w, .010f, w});
  t.marco("tablero", mover(0, .049f, 0));
  t.foco({0, .34f, .30f}, .10f, V3{1, .62f, .50f} * .012f);
  // brazo robot, sentado enfrente de quien juega; llega a las 64 casillas
  {
    const u32 na = 0xff8e5c, bl = 0xf7f1ff, ne = 0x33264f;
    o.mete(mover(0, .045f, -.372f));
    o.pinta(0x3a2b5c, PLASTICO, 110).cilindro({0, -.30f, 0}, .112f, .092f, .296f, .008f, 28);
    o.pinta(0xffcc8a, LUZ, 60, 50).mete(mover(0, -.010f, 0)).torno({{.090f, 0}, {.0935f, .004f}, {.090f, .008f}}, 28, 60).saca();
    Obra& g = t.viva("robot0", mover(0, .002f, 0) * girY(-PI / 2));
    g.pinta(bl, PLASTICO, 80).cilindro({0, 0, 0}, .078f, .064f, .046f, .012f, 26).caja({0, .078f, -.037f}, {.084f, .096f, .020f}, .009f, 2).caja({0, .078f, .037f}, {.084f, .096f, .020f}, .009f, 2);
    g.pinta(ne, PLASTICO, 90).mete(mover(0, .10f, 0) * girX(PI / 2)).cilindro({0, -.055f, 0}, .030f, .030f, .11f, .006f, 20).saca();
    int p0 = t.ultima();
    Obra& h = t.viva("robot1", mover(0, .10f, 0), true, p0);
    h.pinta(na, PLASTICO, 80).capsula({0, 0, 0}, {0, .36f, 0}, .029f, .024f, 18).pinta(bl, PLASTICO, 80).caja({0, .18f, .0235f}, {.027f, .20f, .010f}, .004f, 1).pinta(0xffcc8a, LUZ, 60, 40).caja({0, .18f, .0295f}, {.006f, .16f, .002f});
    h.pinta(ne, PLASTICO, 90).mete(mover(0, .36f, 0) * girX(PI / 2)).cilindro({0, -.040f, 0}, .032f, .032f, .08f, .007f, 20).saca();
    int p1 = t.ultima();
    Obra& k = t.viva("robot2", mover(0, .36f, 0), true, p1);
    k.pinta(na, PLASTICO, 80).capsula({0, 0, 0}, {0, .34f, 0}, .024f, .016f, 18).pinta(bl, PLASTICO, 80).caja({0, .15f, .0185f}, {.020f, .15f, .008f}, .003f, 1);
    k.pinta(ne, PLASTICO, 90).mete(mover(0, .34f, 0) * girX(PI / 2)).cilindro({0, -.026f, 0}, .022f, .022f, .052f, .005f, 18).saca();
    int p2 = t.ultima();
    Obra& m = t.viva("robot3", mover(0, .34f, 0), true, p2);
    m.pinta(bl, PLASTICO, 80).cilindro({0, .008f, 0}, .015f, .021f, .026f, .004f, 18).pinta(ne, PLASTICO, 90).caja({0, .038f, 0}, {.056f, .011f, .020f}, .003f, 1);
    int p3 = t.ultima();
    for (int s : {-1, 1}) t.viva(s < 0 ? "dedo0" : "dedo1", mover(s * .022f, .041f, 0), true, p3).pinta(ne, PLASTICO, 90).caja({0, .017f, 0}, {.007f, .036f, .016f}, .0025f, 1).pinta(na, TELA, 200).caja({-s * .004f, .024f, 0}, {.003f, .018f, .014f});
    o.saca();
  }
  t.saca();
  // Las piezas son moldes: en la portada posan y en la ficha juegan. El índice es el del motor: P C A T D R, blancas y negras.
  for (int i = 0; i < 12; i++) { const int forma[6] = {0, 5, 2, 1, 4, 3}; pieza(t.molde("pieza" + std::to_string(i)), forma[i % 6], {}, 1, i < 6 ? blanca : negra); }
  t.molde("luz").pinta(0xffffff, LUZ, 90, 26).caja({0, .5f, 0}, {1, 1, 1});
  // cámara que mira el tablero
  {
    Obra& c = t.en(-.46f, -.14f, .5f);
    c.pinta(0x4b3a70, METAL, 90).cilindro({0, -.02f, 0}, .012f, .009f, .37f, .002f, 10).cilindro({0, -.01f, 0}, .036f, .03f, .015f, .003f, 16);
    c.mete(mover(0, .36f, 0) * girY(.55f) * girX(.55f));
    c.pinta(0xf7f1ff, PLASTICO, 80).caja({0, 0, 0}, {.07f, .055f, .1f}, .010f, 2).pinta(0x33264f, PLASTICO, 60).mete(mover(0, 0, .045f) * girX(PI / 2)).cilindro({0, 0, 0}, .022f, .025f, .03f, .003f, 18).saca();
    c.pinta(0xf2a8ff, LUZ, 40, 60); losa(c, {0, 0, .075f}, .017f, .004f, 16);
    c.pinta(0xff4a5d, LUZ, 40, 120).esfera({.024f, .03f, .03f}, V3(.006f), 8);
    t.foco({0, 0, .13f}, .03f, V3{.85f, .5f, 1} * .012f, .16f);
    c.saca();
    t.saca();
  }
  // el ceviche del nombre
  {
    Obra& c = t.en(.335f, .10f, .2f, 1.45f);
    c.pinta(0xfdf6ff, PLASTICO, 60).mete(mover(0, -.004f, 0)).torno({{0, 0}, {.03f, 0}, {.034f, .010f}, {.06f, .034f}, {.074f, .048f}, {.071f, .05f}, {.056f, .038f}, {0, .032f}}, 26, 50).saca();
    c.pinta(0xfff0c9, MATE, 160).esfera({0, .034f, 0}, {.056f, .008f, .056f}, 16);
    const u32 v[4] = {0xfff2ea, 0xffc9b0, 0xffe3d6, 0xff9d86};
    for (int i = 0; i < 14; i++) { float g = i * 2.4f, r = .044f * std::sqrt((i + .5f) / 14); c.pinta(v[i % 4], PLASTICO, 90).mete(mover(std::cos(g) * r, .046f + .012f * (1 - r / .044f), std::sin(g) * r) * giros({azarS(i, 1), azarS(i, 2) * 3, azarS(i, 3)})).caja({0, 0, 0}, {.020f, .015f, .017f}, .004f, 1).saca(); }
    for (int i = 0; i < 5; i++) { std::vector<V3> p; float g = i * 1.3f; for (int k = 0; k <= 8; k++) { float q = g + k * .3f; p.push_back({std::cos(g) * .016f + std::cos(q) * .02f, .06f + .003f * std::sin(k * .9f) + .002f * i, std::sin(g) * .016f + std::sin(q) * .02f}); } c.pinta(0xc24fa4, PLASTICO, 100).tubo(p, [](float) { return .0026f; }, 5); }
    c.mete(mover(.05f, .066f, -.02f) * giros({.2f, -.5f, -.35f})); c.pinta(0x8fd84a, PLASTICO, 90); losa(c, {0, 0, 0}, .031f, .008f, 22); c.pinta(0xf0ffc9, PLASTICO, 90); losa(c, {0, 0, 0}, .027f, .0095f, 22); for (int i = 0; i < 8; i++) c.pinta(0xb6ea6e, LUZ, 80, 14).mete(girZ(TAU * i / 8)).extruye({{.005f, 0}, {.023f, .0068f}, {.023f, -.0068f}}, .0108f).saca(); c.saca();
    c.pinta(0x6fc46a, TELA, 200).esfera({-.012f, .068f, .012f}, {.010f, .003f, .006f}, 8).esfera({.002f, .07f, .02f}, {.008f, .003f, .005f}, 8);
    t.saca();
  }
  farola(t, -.41f, .19f, .15f); farola(t, .24f, .215f, .15f); farola(t, .47f, .06f, .15f);
  arbol(t, .46f, -.20f, 3, 1.4f, 0xffa6d8); arbol(t, -.42f, -.31f, 3, 1.5f, 0xf28fce); arbol(t, .29f, -.34f, 0, 1.3f, 0x8a4fc0); arbol(t, -.53f, .10f, 1, .9f, 0xc77be8);
  mata(t, -.36f, .20f, .9f, 0xd98be0); mata(t, .22f, -.12f, .8f, 0xd98be0);
}

// ---- Suelo, camino y relleno entre barrios ------------------------------------------------------------------------------
inline void suelo(Taller& t) {
  const u32 tinta[6] = {0x7a68dc, 0x3f86c8, 0xc96b52, 0xb79a63, 0x3fa092, 0xa565bd};
  Obra& o = t.fijo[6];
  o.pinta(0xffffff, HIERBA, 225);
  std::vector<float> bs;
  auto tramo = [&](float a, float b, float p) { for (float x = a; x < b - p * .4f; x += p) bs.push_back(x); };
  tramo(-.80f, -.62f, .06f); tramo(-.62f, -.40f, .044f); tramo(-.40f, .50f, .024f); tramo(.50f, 1.05f, .034f); tramo(1.05f, 1.54f, .06f); bs.push_back(PI / 2 - .0002f);
  const int n = 270;
  auto col = [&](float a, float b) {
    float f = std::fmod(a + TAU, TAU) / (PI / 3);
    int i = int(std::floor(f + .5f)) % 6;
    float k = std::fabs(f - std::floor(f + .5f)) * 2;
    V3 d = dirDe(a, b);
    float r = ruido3(d * 9.f, 31), q = ruido3(d * 27.f, 77);
    u32 c = mixHex(tinta[i], 0x453a96, suave(.42f, 1.02f, k + r * .16f) * .85f);
    c = mixHex(c, 0x40359a, suave(.50f, .98f, b + r * .1f));
    return tono(c, 1 + .16f * r + .10f * q);
  };
  u32 base = u32(o.v.size());
  for (float b : bs) for (int i = 0; i <= n; i++) {
    float a = TAU * i / n, e = .008f;
    V3 p = dirDe(a, b) * radio(a, b), x = dirDe(a + e, b) * radio(a + e, b) - dirDe(a - e, b) * radio(a - e, b), y = dirDe(a, b + e) * radio(a, b + e) - dirDe(a, b - e) * radio(a, b - e);
    V3 nn = unir(cruz(y, x));
    if (punto(nn, p) < 0) nn = -nn;
    o.color = col(a, b);
    o.pon(p, nn, a, b);
  }
  for (int j = 0; j + 1 < int(bs.size()); j++) for (int i = 0; i < n; i++) { u32 a = base + j * (n + 1) + i; o.cuad(a, a + 1, a + n + 2, a + n + 1); }
  // camino con bordillo y trazos: el movimiento se lee en ellos
  std::vector<V3> p, nm;
  for (int i = 0; i <= 200; i++) { float a = TAU * i / 200; V3 d = dirDe(a, SENDA); p.push_back(d * 1.004f); nm.push_back(d); }
  o.pinta(0x7468b4, PIEDRA, 215); cinta(o, p, nm, .148f, .012f);
  o.pinta(0xb3a4e6, PIEDRA, 210); cinta(o, p, nm, .122f, .017f);
  for (int i = 0; i < 66; i++) { float a = TAU * i / 66; o.pinta(0xffb07a, LUZ, 160, 34).mete(girZ(-a) * girX(SENDA) * mover(0, 1.0135f, 0)).caja({0, 0, 0}, {.044f, .003f, .009f}).saca(); }
  // entre barrio y barrio
  Dado d(41);
  for (int i = 0; i < 6; i++) {
    float a = PI / 6 + i * PI / 3;
    u32 c = mixHex(tinta[i], tinta[(i + 1) % 6], .5f);
    roca(t, a - .05f, .12f, 1.3f, mixHex(c, 0x8f86c8, .5f));
    roca(t, a + .07f, -.10f, 1.6f, mixHex(c, 0x8f86c8, .6f));
    cristal(t, a + .015f, .05f, 1.15f, i % 2 ? 0xffb48c : 0xa58cff);
    farola(t, a, .20f, .16f);
    arbol(t, a - .03f, -.20f, i % 3 == 1 ? 1 : 0, 1.35f, tono(mixHex(tinta[i], 0x6a55c8, .35f), .95f));
    for (int k = 0; k < 7; k++) {
      float x = a + d.entre(-.5f, .5f), y = d.entre(.46f, .96f);
      int q = d.ent(5);
      if (q < 2) arbol(t, x, y, d.ent(4), d.entre(.5f, .8f), tono(mixHex(tinta[(i + (x > a)) % 6], 0x5a49b4, .3f), 1.05f));
      else if (q < 4) roca(t, x, y, d.entre(.7f, 1.4f), 0x6a5fb0);
      else mata(t, x, y, 1.1f, tinta[i]);
    }
    farola(t, a + d.entre(-.35f, .35f), d.entre(.5f, .62f), .13f);
    cristal(t, a + d.entre(-.4f, .4f), d.entre(.7f, .95f), .9f, i % 2 ? 0xa58cff : 0x72e2cc);
  }
}

// ---- Mini Giancarlo --------------------------------------------------------------------------------------------------------
// De pie en el origen, mirando a +Z. Los pivotes son las articulaciones.
inline void giancarlo(std::vector<Pieza>& ps) {
  const u32 azul = 0x2a2ee6, piel = 0xe39a52, pelo = 0x1d1924, vaq = 0x2c3568, crema = 0xf4ead8;
  auto nueva = [&](const char* n, const M4& m, int padre) -> Obra& { Pieza p; p.n = n; p.pivote = m; p.padre = padre; p.viva = true; ps.push_back(p); return ps.back().o; };
  int raiz = int(ps.size());
  {
    Obra& o = nueva("yo", M4(), -1);
    // sudadera con capucha
    o.pinta(azul, TELA, 215).mete(escala({1.08f, 1, .84f})).torno({{0, .066f}, {.046f, .066f}, {.053f, .072f}, {.057f, .09f}, {.056f, .115f}, {.049f, .145f}, {.036f, .166f}, {.022f, .176f}, {0, .178f}}, 24, 70).saca();
    o.pinta(tono(azul, .86f), TELA, 215).mete(escala({1.08f, 1, .84f}) * mover(0, .062f, 0)).torno({{0, 0}, {.047f, 0}, {.052f, .006f}, {.050f, .014f}, {.04f, .016f}}, 24, 60).saca();
    { std::vector<V3> p; for (int i = 0; i <= 26; i++) { float g = TAU * i / 26; p.push_back({std::cos(g) * .041f, .163f + .012f * -std::sin(g) + (std::sin(g) > .6f ? -.006f : 0), std::sin(g) * .034f - .003f}); } o.pinta(tono(azul, 1.08f), TELA, 215).tubo(p, [](float k) { return .0135f + .007f * std::max(0.f, -std::sin(TAU * k)); }, 10, false); }
    o.pinta(tono(azul, .9f), TELA, 215).caja({.012f, .094f, .046f}, {.05f, .030f, .012f}, .005f, 1);
    for (int s : {-1, 1}) o.pinta(crema, CUERDA, 170).capsula({s * .013f, .152f, .040f}, {s * .015f, .122f, .049f}, .0024f, .0024f, 6).pinta(0xb9b2c6, METAL, 80).esfera({s * .013f, .154f, .0395f}, V3(.0036f), 8);
    // brazo izquierdo que abraza el portátil
    o.pinta(azul, TELA, 215).capsula({.053f, .148f, 0}, {.076f, .108f, .012f}, .0175f, .0165f, 12).capsula({.076f, .108f, .012f}, {.054f, .088f, .052f}, .0165f, .0155f, 12);
    o.pinta(piel, TELA, 205).esfera({.044f, .086f, .062f}, {.0145f, .013f, .013f}, 12);
    o.mete(mover(.026f, .114f, .062f) * giros({-.10f, .22f, .06f}));
    o.pinta(0x55525f, METAL, 90).caja({0, 0, 0}, {.092f, .064f, .006f}, .0028f, 1).pinta(0x3a3844, PLASTICO, 110).caja({0, 0, -.0045f}, {.092f, .064f, .004f}, .0018f, 1);
    const char* inv[8] = {"..1.....1..", "...1...1...", "..1111111..", ".11.111.11.", "11111111111", "1.1111111.1", "1.1.....1.1", "...11.11..."};
    for (int f = 0; f < 8; f++) for (int k = 0; k < 11; k++) if (inv[f][k] == '1') o.pinta(0xc6f21a, LUZ, 90, 62).caja({(k - 5) * .0042f, (3.5f - f) * .0042f, .0033f}, {.0043f, .0043f, .0012f});
    o.saca();
  }
  {  // cabeza: origen en el cuello
    Obra& o = nueva("yo-cabeza", mover(0, .172f, .002f), raiz);
    o.pinta(piel, TELA, 205).cilindro({0, -.012f, 0}, .021f, .021f, .03f, .002f, 14);
    o.esfera({0, .074f, .002f}, {.066f, .074f, .060f}, 32).esfera({0, .042f, .010f}, {.056f, .040f, .052f}, 24);
    for (int s : {-1, 1}) o.esfera({s * .068f, .062f, -.004f}, {.013f, .020f, .014f}, 14).pinta(tono(piel, .82f), TELA, 205).esfera({s * .0735f, .062f, .001f}, {.007f, .011f, .009f}, 10).pinta(piel, TELA, 205);
    // boca abierta
    auto frente = [](float x, float y) { float q = 1 - (x * x) / (.066f * .066f) - (y - .074f) * (y - .074f) / (.074f * .074f), r = 1 - (x * x) / (.056f * .056f) - (y - .042f) * (y - .042f) / (.04f * .04f); return std::max(q > 0 ? .002f + .060f * std::sqrt(q) : 0.f, r > 0 ? .010f + .052f * std::sqrt(r) : 0.f); };
    auto pega = [&](const Forma& f, u32 c, float sube, u8 m = MATE, u8 r = 170) {  // calcomanía curvada sobre la cara
      o.pinta(c, m, r);
      V2 g{}; for (V2 p : f) g = g + p * (1.f / f.size());
      u32 k = u32(o.v.size());
      const int an = 5; int n = int(f.size());
      for (int a = 0; a <= an; a++) for (V2 p : f) { V2 q = g + (p - g) * (float(a) / an); o.pon({q.x, q.y, frente(q.x, q.y) + sube}, unir(V3{q.x * 6, (q.y - .06f) * 5, 1})); }
      for (int a = 0; a < an; a++) for (int i = 0; i < n; i++) { u32 x = k + a * n + i, y = k + a * n + (i + 1) % n; o.cuad(x, x + n, y + n, y); }
    };
    Forma boca = cerrada({{-.040f, .043f}, {-.020f, .036f}, {0, .034f}, {.020f, .036f}, {.040f, .043f}, {.034f, .024f}, {.018f, .010f}, {0, .006f}, {-.018f, .010f}, {-.034f, .024f}}, 3);
    pega(boca, 0x17101a, .0012f);
    pega(cerrada({{-.017f, .017f}, {-.008f, .023f}, {0, .021f}, {.008f, .023f}, {.017f, .017f}, {.010f, .010f}, {0, .008f}, {-.010f, .010f}}, 3), 0xee3b3b, .0024f);
    // ojos, gafas y nariz
    for (int s : {-1, 1}) {
      o.pinta(0xffffff, PLASTICO, 60).esfera({s * .0245f, .083f, .050f}, {.0205f, .0205f, .0145f}, 18);
      o.pinta(0x120d18, PLASTICO, 40).esfera({s * .0205f, .0815f, .0615f}, {.0068f, .0072f, .0045f}, 12).pinta(0xffffff, LUZ, 40, 40).esfera({s * .0205f + .0022f, .0842f, .0655f}, V3(.0016f), 6);
      std::vector<V3> p; for (int i = 0; i <= 24; i++) { float g = TAU * i / 24, c = std::cos(g), n = std::sin(g); p.push_back({s * .0262f + std::copysign(std::pow(std::fabs(c), .55f), c) * .0262f, .0825f + std::copysign(std::pow(std::fabs(n), .55f), n) * .0205f, .064f - .010f * std::pow(std::fabs(s * .0262f + c * .026f) / .052f, 2.f)}); }
      o.pinta(0x15111b, PLASTICO, 60).tubo(p, [](float) { return .0044f; }, 8, false);
      o.capsula({s * .053f, .086f, .056f}, {s * .070f, .080f, .004f}, .0034f, .0030f, 8);
      o.pinta(pelo, TELA, 220).capsula({s * .012f, .1105f, .0565f}, {s * .043f, .1125f, .0455f}, .0048f, .0040f, 10);
    }
    o.pinta(0x15111b, PLASTICO, 60).capsula({-.004f, .088f, .0645f}, {.004f, .088f, .0645f}, .004f, .004f, 8);
    o.pinta(tono(piel, .92f), TELA, 205).esfera({0, .0665f, .0685f}, {.0165f, .0150f, .0145f}, 18);
    // pelo alborotado: casquete y mechones que caen desde la coronilla y levantan la punta
    o.pinta(pelo, TELA, 175).esfera({0, .104f, -.006f}, {.0745f, .062f, .0635f}, 30).esfera({0, .066f, -.026f}, {.070f, .060f, .050f}, 20);
    Dado d(23);
    auto mechon = [&](float g, float p0, float p1, float grueso, float vuelo) {
      std::vector<V3> p;
      float tuerce = d.entre(-.30f, .30f), alza = d.entre(.96f, 1.05f);
      const int n = 9;
      for (int k = 0; k <= n; k++) {
        float x = float(k) / n, q = mezcla(p0, p1, x), a = g + tuerce * x * x, u = suave(.55f, 1.f, x) * vuelo;
        V3 e = {std::sin(a) * std::sin(q), std::cos(q), std::cos(a) * std::sin(q)};
        p.push_back(V3{0, .088f, -.010f} + V3{e.x * .076f, e.y * .072f, e.z * .068f} * alza + V3{e.x, e.y * .3f + .5f, e.z} * u);
      }
      o.pinta(tono(pelo, d.entre(.8f, 1.35f)), TELA, 165).tubo(p, [=](float k) { return grueso * std::sqrt(std::max(0.f, 1 - k)) * (.55f + .9f * k * (1 - k) * 2) + .0006f; }, 7);
    };
    for (int i = 0; i < 15; i++) mechon(TAU * i / 15 + d.entre(-.15f, .15f), .05f, d.entre(.85f, 1.05f), .0165f, d.entre(.006f, .020f));
    for (int i = 0; i < 26; i++) {
      float g = TAU * i / 26 + d.entre(-.1f, .1f), f = std::cos(g);  // 1 delante, -1 detrás
      float fin = f > .55f ? d.entre(1.02f, 1.24f) : f > -.2f ? d.entre(1.45f, 1.75f) : d.entre(1.9f, 2.25f);
      mechon(g, .45f, fin, .0150f, f > .55f ? d.entre(.004f, .012f) : d.entre(.012f, .026f));
    }
    for (int i = 0; i < 9; i++) mechon(TAU * d(), .1f, d.entre(.5f, .9f), .0085f, d.entre(.024f, .036f));
  }
  {  // brazo derecho: origen en el hombro
    Obra& o = nueva("yo-brazo", mover(-.053f, .148f, 0), raiz);
    o.pinta(azul, TELA, 215).capsula({0, 0, 0}, {-.012f, -.036f, .002f}, .0175f, .0165f, 12).capsula({-.012f, -.036f, .002f}, {-.012f, -.066f, .012f}, .0165f, .0150f, 12);
    o.pinta(tono(azul, .86f), TELA, 215).capsula({-.012f, -.066f, .012f}, {-.012f, -.070f, .013f}, .0158f, .0158f, 12);
    o.pinta(piel, TELA, 205).esfera({-.012f, -.084f, .016f}, {.0135f, .0145f, .0125f}, 14).capsula({-.004f, -.082f, .022f}, {.002f, -.090f, .026f}, .0052f, .0046f, 8);
  }
  for (int s : {-1, 1}) {  // piernas: origen en la cadera
    Obra& o = nueva(s < 0 ? "yo-pierna1" : "yo-pierna2", mover(s * .024f, .076f, 0), raiz);
    o.pinta(vaq, TELA, 215).capsula({0, 0, 0}, {0, -.050f, 0}, .0215f, .0185f, 12);
    o.pinta(tono(vaq, 1.18f), TELA, 215).capsula({0, -.050f, 0}, {0, -.053f, 0}, .0196f, .0196f, 12);
    o.pinta(0xfff7ea, PLASTICO, 120).esfera({0, -.066f, .009f}, {.0185f, .0125f, .0285f}, 14).pinta(0xff7a4a, PLASTICO, 130).caja({0, -.0735f, .008f}, {.034f, .006f, .054f}, .0028f, 1);
  }
}
