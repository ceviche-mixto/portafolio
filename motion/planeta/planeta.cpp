// Planeta del portafolio: modela los barrios con la geometría de motor-cpp, hornea la luz y escribe la malla para WebGL.
// Uso: planeta <salida.bin> [muestras]. Junto a la malla deja <salida>-dia.bin, el color sin luz que necesita el sol de A21.
#include "barrios.h"

static const Cielo CIELO = {
  {.34f, .33f, .80f}, {.62f, .42f, .74f}, {.12f, .08f, .24f},
  {{{-.50f, .80f, .66f}, {1.18f, 1.08f, 1.42f}, .15f}, {{.82f, .34f, -.55f}, {2.1f, .92f, .46f}, .2f}},
};
constexpr float M0 = 2.5f, M1 = 5.f, Q = 8000.f;  // topes de color y escala de posición (caben 2,3 radios)

int main(int argc, char** argv) {
  if (argc < 2) { std::puts("planeta <salida.bin> [muestras]"); return 1; }
  int muestras = argc > 2 ? std::atoi(argv[2]) : 320;
  Taller t;
  void (*barrios[6])(Taller&) = {gradeo, onectrl, studio, a21, londres, cevichess};
  t.barrio = 6; suelo(t);
  for (int i = 0; i < 6; i++) { t.barrio = i; barrios[i](t); }
  std::vector<Pieza> ps;
  for (int i = 0; i < 7; i++) { Pieza p; p.n = "fijo"; p.o = std::move(t.fijo[i]); p.barrio = i; ps.push_back(std::move(p)); }
  for (auto& p : t.ps) { if (p.padre >= 0) p.padre += 7; ps.push_back(std::move(p)); }
  size_t corte = ps.size();
  giancarlo(ps);

  for (size_t i = 0; i < ps.size(); i++) {
    size_t a = ps[i].o.i.size() / 3;
    if (i != 6 && i < corte && !ps[i].molde && ps[i].n.rfind("eq", 0)) afina(ps[i].o, ps[i].viva ? .09f : .060f, ps[i].pivote);
    std::printf("%-16s %6zu -> %6zu triángulos, %6zu vértices\n", ps[i].n.c_str(), a, ps[i].o.i.size() / 3, ps[i].o.v.size());
  }
  std::vector<int> mundo, mini;
  std::vector<Pieza> banco;  // los moldes se hornean separados y de pie sobre un suelo
  std::vector<int> moldes, todoBanco;
  for (size_t i = 0; i < ps.size(); i++) {
    if (!ps[i].molde) { (i < corte ? mundo : mini).push_back(int(i)); continue; }
    Pieza p = ps[i], suelo;
    p.pivote = mover(moldes.size() * 6.f, 0, 0); p.proyecta = true;
    suelo.o.pinta(0xffffff, MATE, 200).caja({moldes.size() * 6.f, -.05f, 0}, {5, .1f, 5});
    moldes.push_back(int(i));
    banco.push_back(std::move(p)); banco.push_back(std::move(suelo));
  }
  for (size_t i = 0; i < banco.size(); i++) todoBanco.push_back(int(i));
  std::vector<std::vector<char>> tapados(ps.size());
  auto luz = hornea(ps, mundo, CIELO, t.focos, false, muestras, &tapados);
  auto luzMini = hornea(ps, mini, CIELO, {}, true, muestras);
  for (int i : mini) luz[i] = std::move(luzMini[i]);
  auto luzBanco = hornea(banco, todoBanco, CIELO, {}, true, muestras);
  for (size_t i = 0; i < moldes.size(); i++) { luz[moldes[i]] = std::move(luzBanco[2 * i]); for (Vh& v : luz[moldes[i]]) v.p = v.p - V3{i * 6.f, 0, 0}; }

  // Desde dónde se mira: portada, fichas y sus vuelos, con el planeta en cualquier giro de los que se ven.
  std::vector<V3> ojos;
  for (int i = -10; i <= 10; i++) for (V3 q : {V3{0, 2.5f, 7.1f}, V3{0, 1.7f, 3.6f}, V3{0, 2.2f, 2.9f}, V3{0, 3.3f, 2.4f}}) ojos.push_back(en(girZ(i * .13f), q));
  // Junta todo en una malla; las piezas vivas guardan su tramo de índices.
  std::vector<int16_t> c[4];
  std::vector<u8> d[8];
  std::vector<int8_t> n[4];
  std::vector<u8> dia[3];
  std::vector<u32> idx;
  std::string js = "{\"piezas\":[";
  auto num = [](float x) { char b[24]; std::snprintf(b, sizeof b, "%.5g", x); return std::string(b); };
  auto raiz = [](float x, float tope, int paso = 2) { return u8(std::min(255l, std::lround(std::sqrt(lim(x / tope)) * 255 / paso) * paso)); };  // el paso ahorra un tercio al comprimir
  int total = 0;
  std::string tramos;
  for (size_t k = 0; k < ps.size(); k++) {
    Pieza& p = ps[k];
    auto& v = luz[k];
    std::vector<int> nuevo(v.size(), -1);
    int ini = int(idx.size()), fuera = 0;
    for (size_t j = 0; j < p.o.i.size(); j += 3) {
      bool oculto = !p.viva && tapados[k][j / 3];
      if (!p.viva && !oculto) {  // el planeta solo gira sobre su eje: lo que da la espalda a todas las cámaras no se ve nunca
        V3 g = v[p.o.i[j]].n + v[p.o.i[j + 1]].n + v[p.o.i[j + 2]].n, q = (v[p.o.i[j]].p + v[p.o.i[j + 1]].p + v[p.o.i[j + 2]].p) * (1 / 3.f);
        g = unir(g);
        M4 cima = girZ(std::atan2(q.x, q.y));
        g = dirEn(cima, g); q = en(cima, q);
        oculto = true;
        for (const V3& ojo : ojos) if (punto(g, unir(ojo - q)) > -.12f) { oculto = false; break; }
      }
      if (oculto) { fuera++; continue; }
      for (int e = 0; e < 3; e++) {
        u32 i = p.o.i[j + e];
        if (nuevo[i] < 0) {
          nuevo[i] = total++;
          const Vert& a = p.o.v[i];
          const Vh& h = v[i];
          float barrio = float(p.barrio);
          if (p.barrio == 6 && !p.viva) { barrio = std::atan2(h.p.x, h.p.y) / (PI / 3); if (barrio < 0) barrio += 6; }
          if (k >= corte) barrio = 0;
          V3 q = p.viva ? a.p : h.p, nn = h.n;
          if (p.viva) { M4 m = enPlaneta(ps, int(k)); nn = unir(V3{punto(h.n, unir(m.col(0))), punto(h.n, unir(m.col(1))), punto(h.n, unir(m.col(2)))}); }
          c[0].push_back(int16_t(std::lround(q.x * Q))); c[1].push_back(int16_t(std::lround(q.y * Q))); c[2].push_back(int16_t(std::lround(q.z * Q)));
          c[3].push_back(int16_t(std::lround(barrio * 1000)));
          n[0].push_back(int8_t(std::lround(nn.x * 127))); n[1].push_back(int8_t(std::lround(nn.y * 127))); n[2].push_back(int8_t(std::lround(nn.z * 127))); n[3].push_back(int8_t(std::lround(lim(h.ao) * 31) * 4));
          bool es = a.m[0] == LUZ;
          V3 alb = es ? h.alb * 4 : h.alb, x = es || p.viva ? alb : h.alb * h.e0, y = h.alb * h.e1;
          float tx = es || p.viva ? 1.f : M0;
          d[0].push_back(raiz(x.x, tx)); d[1].push_back(raiz(x.y, tx)); d[2].push_back(raiz(x.z, tx)); d[3].push_back(u8(255 - a.m[1]));
          if (k < 7) { dia[0].push_back(raiz(h.alb.x, 1)); dia[1].push_back(raiz(h.alb.y, 1)); dia[2].push_back(raiz(h.alb.z, 1)); }
          d[4].push_back(raiz(y.x, M1, 3)); d[5].push_back(raiz(y.y, M1, 3)); d[6].push_back(raiz(y.z, M1, 3)); d[7].push_back(es ? a.m[3] : 0);
        }
        idx.push_back(u32(nuevo[i]));
      }
    }
    if (p.viva) {
      js += "{\"n\":\"" + p.n + "\",\"p\":" + std::to_string(p.padre < 0 ? -1 : p.padre - 6) + ",\"b\":" + std::to_string(p.barrio) + (p.molde ? ",\"o\":1" : "") + ",\"i\":" + std::to_string(ini) + ",\"c\":" + std::to_string(idx.size() - ini) + ",\"m\":[";
      for (int e = 0; e < 16; e++) js += (e ? "," : "") + num(p.pivote.m[e]);
      js += "]},";
    }
    if (k < 7) tramos += (k ? ",[" : "[") + std::to_string(ini) + "," + std::to_string(idx.size() - ini) + "]";
    if (k == 6) js += "{\"n\":\"mundo\",\"p\":-1,\"b\":6,\"i\":0,\"c\":" + std::to_string(idx.size()) + ",\"m\":[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},";
    if (fuera) std::printf("%-16s %d triángulos ocultos fuera\n", p.n.c_str(), fuera);
  }
  js.back() = ']';
  js += ",\"halos\":[";
  for (auto& h : t.halos) { V3 col = h.c * (1 / std::max({h.c.x, h.c.y, h.c.z})); js += "[" + num(h.p.x) + "," + num(h.p.y) + "," + num(h.p.z) + "," + num(h.r) + "," + num(col.x) + "," + num(col.y) + "," + num(col.z) + "," + std::to_string(h.barrio) + "],"; }
  js.back() = ']';
  js += ",\"tramos\":[" + tramos + "],\"marcos\":{";
  for (auto& [nombre, m] : t.marcos) { js += "\"" + nombre + "\":["; for (int e = 0; e < 16; e++) js += (e ? "," : "") + num(m.m[e]); js += "],"; }
  js.back() = '}';
  js += ",\"q\":" + num(Q) + ",\"m0\":" + num(M0) + ",\"m1\":" + num(M1) + "}";

  Flujo f;
  f.u32_(u32(js.size()));
  f.b.insert(f.b.end(), js.begin(), js.end());
  f.u32_(u32(total));
  f.u32_(u32(idx.size()));
  for (auto& x : c) f.canal(x);
  for (auto& x : n) f.canal(x);
  for (auto& x : d) f.canal(x);
  // Índices como distancia al mayor visto: casi todos caben en un byte.
  u32 tope = 0;
  std::vector<u8> plano[3];
  for (u32 i : idx) { u32 q = tope - i; if (!q) tope++; for (int s = 0; s < 3; s++) plano[s].push_back(u8(q >> (8 * s))); }
  for (auto& x : plano) f.b.insert(f.b.end(), x.begin(), x.end());
  std::ofstream(argv[1], std::ios::binary).write(reinterpret_cast<char*>(f.b.data()), long(f.b.size()));
  Flujo g;
  g.u32_(u32(dia[0].size()));
  for (auto& x : dia) g.canal(x);
  std::string otro = argv[1];
  std::ofstream(otro.substr(0, otro.rfind('.')) + "-dia.bin", std::ios::binary).write(reinterpret_cast<char*>(g.b.data()), long(g.b.size()));
  std::printf("%d vértices, %zu triángulos, %.2f MB, %zu focos\n", total, idx.size() / 3, f.b.size() / 1e6, t.focos.size());
}
