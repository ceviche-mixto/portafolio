// Horno: luz horneada por vértice con trazado de rayos y salida compacta para WebGL.
// Todo se calcula en el marco del planeta; «arriba» es la dirección radial de cada punto del anillo.
#pragma once
#include "obra.h"
#include <atomic>
#include <fstream>
#include <thread>

struct Foco { V3 p; float r; V3 c; };                       // farola o ventana que alumbra alrededor
struct Halo { V3 p; float r; V3 c; int barrio; };           // resplandor que se pinta sumando
struct Pieza {
  std::string n;
  Obra o;                 // en coordenadas propias
  M4 pivote;              // de la pieza al padre (planeta si no hay padre)
  int padre = -1, barrio = 6;
  bool viva = false;      // se mueve en la web: guarda albedo y la luz se calcula allí
  bool molde = false;     // viva y sin sitio propio: se hornea aparte y la web la repite
  bool proyecta = true;   // tapa la luz de las demás al hornear
};

inline M4 enPlaneta(const std::vector<Pieza>& ps, int i) { return ps[i].padre < 0 ? ps[i].pivote : enPlaneta(ps, ps[i].padre) * ps[i].pivote; }

// Parte las aristas largas. La decisión depende solo de la arista, así que dos caras vecinas la parten igual y no se abren grietas.
inline void afina(Obra& o, float tope, const M4& m) {
  for (int vuelta = 0; vuelta < 6; vuelta++) {
    std::map<std::pair<u32, u32>, u32> medio;
    std::vector<u32> r;
    r.reserve(o.i.size() * 2);
    bool hubo = false;
    auto parte = [&](u32 a, u32 b) -> int {
      if (largo(en(m, o.v[a].p) - en(m, o.v[b].p)) <= tope) return -1;
      auto k = std::minmax(a, b);
      auto it = medio.find(k);
      if (it != medio.end()) return int(it->second);
      Vert q = o.v[a];
      const Vert& w = o.v[b];
      q.p = (q.p + w.p) * .5f;
      auto des = [](u32 n, int s) { int x = int(n >> s & 1023); return float(x > 511 ? x - 1024 : x) / 511; };
      q.n = empacaN(unir(V3{des(q.n, 0) + des(w.n, 0), des(q.n, 10) + des(w.n, 10), des(q.n, 20) + des(w.n, 20)}));
      u32 c = 0;
      for (int s = 0; s < 32; s += 8) c |= (((o.v[a].c >> s & 255) + (w.c >> s & 255)) / 2) << s;
      q.c = c;
      o.v.push_back(q);
      return int(medio[k] = u32(o.v.size() - 1));
    };
    for (size_t t = 0; t < o.i.size(); t += 3) {
      u32 a = o.i[t], b = o.i[t + 1], c = o.i[t + 2];
      if (o.v[a].m[0] == LUZ) { r.insert(r.end(), {a, b, c}); continue; }  // lo que emite no necesita detalle de sombra
      int x = parte(a, b), y = parte(b, c), z = parte(c, a);
      int n = (x >= 0) + (y >= 0) + (z >= 0);
      if (!n) { r.insert(r.end(), {a, b, c}); continue; }
      hubo = true;
      if (n == 3) { u32 X = u32(x), Y = u32(y), Z = u32(z); r.insert(r.end(), {a, X, Z, X, b, Y, Z, Y, c, X, Y, Z}); continue; }
      while (x < 0 || (n == 2 && y < 0)) { u32 q = a; a = b; b = c; c = q; int w = x; x = y; y = z; z = w; }  // gira hasta que la primera arista esté partida
      if (n == 1) r.insert(r.end(), {a, u32(x), c, u32(x), b, c});
      else r.insert(r.end(), {a, u32(x), u32(y), u32(x), b, u32(y), a, u32(y), c});
    }
    o.i.swap(r);
    if (!hubo) break;
  }
}

struct Rayos {  // árbol de cajas con reparto por superficie
  struct Nodo { V3 a, b; int ini, num; };
  struct Tri { V3 p, e1, e2; };
  std::vector<Tri> t;
  std::vector<int> id;
  std::vector<Nodo> n;
  void monta() {
    int k = int(t.size());
    id.resize(k);
    std::vector<V3> c(k);
    for (int i = 0; i < k; i++) { id[i] = i; c[i] = t[i].p + (t[i].e1 + t[i].e2) * (1 / 3.f); }
    n.clear();
    n.reserve(size_t(k) * 2);
    n.push_back({});
    parte(0, 0, k, c);
    std::vector<Tri> q(k);
    for (int i = 0; i < k; i++) q[i] = t[id[i]];
    t.swap(q);
  }
  static void junta(V3& a, V3& b, V3 p) { a = {std::min(a.x, p.x), std::min(a.y, p.y), std::min(a.z, p.z)}; b = {std::max(b.x, p.x), std::max(b.y, p.y), std::max(b.z, p.z)}; }
  void parte(int nodo, int ini, int fin, const std::vector<V3>& c) {
    V3 a(1e9f), b(-1e9f), ca(1e9f), cb(-1e9f);
    for (int i = ini; i < fin; i++) { const Tri& q = t[id[i]]; junta(a, b, q.p); junta(a, b, q.p + q.e1); junta(a, b, q.p + q.e2); junta(ca, cb, c[id[i]]); }
    n[nodo].a = a; n[nodo].b = b;
    V3 d = cb - ca;
    int eje = d.x > d.y && d.x > d.z ? 0 : d.y > d.z ? 1 : 2;
    auto comp = [&](V3 v) { return eje == 0 ? v.x : eje == 1 ? v.y : v.z; };
    if (fin - ini <= 4 || comp(d) < 1e-7f) { n[nodo].ini = ini; n[nodo].num = fin - ini; return; }
    constexpr int B = 12;
    struct Cubo { V3 a{1e9f}, b{-1e9f}; int k = 0; } cu[B];
    float o = comp(ca), s = B * .9999f / comp(d);
    for (int i = ini; i < fin; i++) { Cubo& q = cu[int((comp(c[id[i]]) - o) * s)]; const Tri& w = t[id[i]]; junta(q.a, q.b, w.p); junta(q.a, q.b, w.p + w.e1); junta(q.a, q.b, w.p + w.e2); q.k++; }
    auto sup = [](V3 x, V3 y) { V3 w = y - x; return w.x < 0 ? 0 : w.x * w.y + w.y * w.z + w.z * w.x; };
    float mejor = 1e30f; int corte = 0;
    for (int k = 1; k < B; k++) {
      V3 a1(1e9f), b1(-1e9f), a2(1e9f), b2(-1e9f); int k1 = 0, k2 = 0;
      for (int j = 0; j < B; j++) if (cu[j].k) { if (j < k) { junta(a1, b1, cu[j].a); junta(a1, b1, cu[j].b); k1 += cu[j].k; } else { junta(a2, b2, cu[j].a); junta(a2, b2, cu[j].b); k2 += cu[j].k; } }
      float g = sup(a1, b1) * k1 + sup(a2, b2) * k2;
      if (k1 && k2 && g < mejor) { mejor = g; corte = k; }
    }
    int medio = int(std::partition(id.begin() + ini, id.begin() + fin, [&](int i) { return int((comp(c[i]) - o) * s) < corte; }) - id.begin());
    if (medio == ini || medio == fin) medio = (ini + fin) / 2;
    int h = int(n.size());
    n.push_back({}); n.push_back({});
    n[nodo].ini = h; n[nodo].num = 0;
    parte(h, ini, medio, c);
    parte(h + 1, medio, fin, c);
  }
  // Devuelve el triángulo más cercano (o el primero que tape, si basta con saber si hay sombra).
  int busca(V3 o, V3 d, float& tmax, float& u, float& w, bool sombra) const {
    V3 inv = {1 / (std::fabs(d.x) > 1e-9f ? d.x : 1e-9f), 1 / (std::fabs(d.y) > 1e-9f ? d.y : 1e-9f), 1 / (std::fabs(d.z) > 1e-9f ? d.z : 1e-9f)};
    int pila[64], s = 0, r = -1;
    pila[s++] = 0;
    auto caja = [&](const Nodo& q) {
      V3 x = (q.a - o) * inv, y = (q.b - o) * inv;
      float a = std::max({std::min(x.x, y.x), std::min(x.y, y.y), std::min(x.z, y.z), 0.f}), b = std::min({std::max(x.x, y.x), std::max(x.y, y.y), std::max(x.z, y.z), tmax});
      return a <= b ? a : 1e30f;
    };
    while (s) {
      const Nodo& q = n[pila[--s]];
      if (q.num) {
        for (int i = q.ini; i < q.ini + q.num; i++) {
          const Tri& k = t[i];
          V3 p = cruz(d, k.e2);
          float det = punto(k.e1, p);
          if (std::fabs(det) < 1e-12f) continue;
          float f = 1 / det;
          V3 z = o - k.p;
          float a = punto(z, p) * f;
          if (a < 0 || a > 1) continue;
          V3 y = cruz(z, k.e1);
          float b = punto(d, y) * f;
          if (b < 0 || a + b > 1) continue;
          float l = punto(k.e2, y) * f;
          if (l > 1e-5f && l < tmax) { tmax = l; u = a; w = b; r = id[i]; if (sombra) return r; }
        }
      } else {
        float a = caja(n[q.ini]), b = caja(n[q.ini + 1]);
        int x = q.ini, y = q.ini + 1;
        if (a > b) { std::swap(a, b); std::swap(x, y); }
        if (b < 1e30f) pila[s++] = y;
        if (a < 1e30f) pila[s++] = x;
      }
    }
    return r;
  }
};

struct Luna { V3 dir, color; float tam; };
struct Cielo { V3 cenit, horizonte, suelo; Luna luces[2]; };

struct Vh { V3 p, n, alb, emi, e0, e1; float ao; };  // vértice horneado

inline float baja2(u32 i) { i = i << 16 | i >> 16; i = (i & 0x55555555u) << 1 | (i & 0xAAAAAAAAu) >> 1; i = (i & 0x33333333u) << 2 | (i & 0xCCCCCCCCu) >> 2; i = (i & 0x0F0F0F0Fu) << 4 | (i & 0xF0F0F0F0u) >> 4; i = (i & 0x00FF00FFu) << 8 | (i & 0xFF00FF00u) >> 8; return i * 2.3283064365386963e-10f; }

template <class F> void reparte(size_t n, F f) {
  std::atomic<size_t> k{0};
  std::vector<std::thread> h;
  for (unsigned i = 0; i < std::max(2u, std::thread::hardware_concurrency()); i++) h.emplace_back([&] { for (size_t a; (a = k.fetch_add(256)) < n;) for (size_t j = a; j < std::min(n, a + 256); j++) f(j); });
  for (auto& x : h) x.join();
}

// «arriba» local: radial en el plano del anillo; cerca de los polos del eje se funde con el frente.
inline V3 arribaDe(V3 p, bool fijo) { if (fijo) return {0, 1, 0}; float r = std::sqrt(p.x * p.x + p.y * p.y); return r > 1e-4f ? V3{p.x / r, p.y / r, 0} : V3{0, 1, 0}; }

inline std::vector<std::vector<Vh>> hornea(std::vector<Pieza>& ps, const std::vector<int>& cuales, const Cielo& c, const std::vector<Foco>& focos, bool fijo, int muestras, std::vector<std::vector<char>>* tapados = nullptr) {
  std::vector<std::vector<Vh>> r(ps.size());
  std::vector<Vh*> todos;
  Rayos rt;
  struct Ref { const Vh* a; const Vh* b; const Vh* c; };
  std::vector<Ref> ref;
  for (int k : cuales) {
    Pieza& q = ps[k];
    M4 m = enPlaneta(ps, k);
    auto& v = r[k];
    v.resize(q.o.v.size());
    for (size_t i = 0; i < v.size(); i++) {
      const Vert& a = q.o.v[i];
      auto des = [&](int s) { int x = int(a.n >> s & 1023); return float(x > 511 ? x - 1024 : x) / 511; };
      v[i].p = en(m, a.p);
      v[i].n = normalEn(m, unir(V3{des(0), des(10), des(20)}));
      v[i].alb = {aLineal((a.c & 255) / 255.f), aLineal((a.c >> 8 & 255) / 255.f), aLineal((a.c >> 16 & 255) / 255.f)};
      v[i].emi = a.m[0] == LUZ ? v[i].alb * (a.m[3] / 32.f) : V3{};
      if (a.m[0] == LUZ) v[i].alb = v[i].alb * .25f;
    }
  }
  for (int k : cuales) {
    for (auto& x : r[k]) todos.push_back(&x);
    if (!ps[k].proyecta) continue;
    const auto& i = ps[k].o.i;
    for (size_t j = 0; j < i.size(); j += 3) { const Vh &a = r[k][i[j]], &b = r[k][i[j + 1]], &d = r[k][i[j + 2]]; rt.t.push_back({a.p, b.p - a.p, d.p - a.p}); ref.push_back({&a, &b, &d}); }
  }
  rt.monta();
  std::printf("horno: %zu vértices, %zu triángulos\n", todos.size(), rt.t.size());
  const float eps = .0012f;
  // Luz directa: dos lunas con penumbra y las farolas del barrio.
  reparte(todos.size(), [&](size_t i) {
    Vh& v = *todos[i];
    V3 U = arribaDe(v.p, fijo), T = {U.y, -U.x, 0}, Z = {0, 0, 1}, o = v.p + v.n * eps;
    v.e0 = v.e1 = {};
    float giro = azar(int(i), 7);
    for (const Luna& l : c.luces) {
      V3 d = unir(T * l.dir.x + U * l.dir.y + Z * l.dir.z);
      if (punto(d, v.n) < -.15f) continue;
      V3 x = unir(cruz(d, std::fabs(d.z) < .9f ? V3{0, 0, 1} : V3{1, 0, 0})), y = cruz(d, x);
      float s = 0;
      const int n = 48;
      for (int k = 0; k < n; k++) {
        float a = TAU * std::fmod(k * .61803398f + giro, 1.f), q = std::sqrt((k + .5f) / n) * l.tam;
        V3 w = unir(d + x * (std::cos(a) * q) + y * (std::sin(a) * q));
        float g = punto(w, v.n), tm = 6, uu, ww;
        if (g > 0 && rt.busca(o, w, tm, uu, ww, true) < 0) s += g;
      }
      v.e0 += l.color * (s / n);
    }
    for (const Foco& f : focos) {
      V3 d = f.p - v.p;
      float l = largo(d);
      if (l > .85f) continue;
      float s = 0;
      const int n = 24;
      for (int k = 0; k < n; k++) {
        float a = TAU * std::fmod(k * .61803398f + giro, 1.f), h = 1 - 2 * (k + .5f) / n, q = std::sqrt(1 - h * h);
        V3 w = d + V3{std::cos(a) * q, h, std::sin(a) * q} * f.r;
        float lw = largo(w), g = punto(w, v.n) / lw, tm = lw - .004f, uu, ww;
        if (g > 0 && rt.busca(o, w * (1 / lw), tm, uu, ww, true) < 0) s += g / (lw * lw + .0025f);
      }
      v.e1 += f.c * (s / n * suave(.85f, .45f, l));
    }
  });
  // Luz del cielo y rebote de color. La primera vuelta es un esbozo; la segunda, la buena.
  for (int vuelta = 0; vuelta < 2; vuelta++) {
    const int n = vuelta ? muestras : muestras / 5;
    std::vector<V3> g0(todos.size()), g1(todos.size());
    std::vector<float> ao(todos.size());
    static std::vector<V3> d0, d1;
    if (!vuelta) { d0.resize(todos.size()); d1.resize(todos.size()); for (size_t i = 0; i < todos.size(); i++) { d0[i] = todos[i]->e0; d1[i] = todos[i]->e1; } }
    reparte(todos.size(), [&](size_t i) {
      Vh& v = *todos[i];
      V3 U = arribaDe(v.p, fijo), o = v.p + v.n * eps, x = unir(cruz(v.n, std::fabs(v.n.z) < .9f ? V3{0, 0, 1} : V3{1, 0, 0})), y = cruz(v.n, x), s0, s1;
      float libre = 0, giro = azar(int(i), 3), giro2 = azar(int(i), 5);
      for (int k = 0; k < n; k++) {
        float u1 = std::fmod(baja2(u32(k)) + giro, 1.f), a = TAU * std::fmod((k + .5f) / n + giro2, 1.f), q = std::sqrt(u1);
        V3 d = x * (std::cos(a) * q) + y * (std::sin(a) * q) + v.n * std::sqrt(std::max(0.f, 1 - u1));
        float tm = 4, uu = 0, ww = 0;
        int h = rt.busca(o, d, tm, uu, ww, false);
        if (h < 0) {
          float e = punto(d, U);
          s0 += e > 0 ? mezcla(c.horizonte, c.cenit, std::sqrt(e)) : mezcla(c.horizonte, c.suelo, std::sqrt(-e));
          libre += 1;
        } else {
          const Ref& f = ref[h];
          float z = 1 - uu - ww;
          s0 += (f.a->alb * f.a->e0) * z + (f.b->alb * f.b->e0) * uu + (f.c->alb * f.c->e0) * ww;
          s1 += (f.a->alb * f.a->e1 + f.a->emi) * z + (f.b->alb * f.b->e1 + f.b->emi) * uu + (f.c->alb * f.c->e1 + f.c->emi) * ww;
          libre += lim(tm / .5f) * .85f;
        }
      }
      g0[i] = s0 * (1.f / n); g1[i] = s1 * (1.f / n); ao[i] = libre / n;
    });
    for (size_t i = 0; i < todos.size(); i++) { todos[i]->e0 = d0[i] + g0[i]; todos[i]->e1 = d1[i] + g1[i]; todos[i]->ao = ao[i]; }
  }
  // Caras metidas dentro de otras: no basta con que lo estén sus vértices, también el centro y los medios.
  if (tapados) for (int k : cuales) if (!ps[k].viva) {
    const auto& ix = ps[k].o.i;
    auto& t = (*tapados)[k];
    t.assign(ix.size() / 3, 0);
    reparte(t.size(), [&](size_t j) {
      const Vh &a = r[k][ix[3 * j]], &b = r[k][ix[3 * j + 1]], &d = r[k][ix[3 * j + 2]];
      if (a.ao > .012f || b.ao > .012f || d.ao > .012f) return;
      V3 n = unir(a.n + b.n + d.n), x = unir(cruz(n, std::fabs(n.z) < .9f ? V3{0, 0, 1} : V3{1, 0, 0})), y = cruz(n, x), q[4] = {(a.p + b.p + d.p) * (1 / 3.f), (a.p + b.p) * .5f, (b.p + d.p) * .5f, (d.p + a.p) * .5f};
      for (V3 o : q) for (int i = 0; i < 24; i++) {
        float u1 = baja2(u32(i)), g = TAU * (i + .5f) / 24, s = std::sqrt(u1), tm = 1, uu, ww;
        if (rt.busca(o + n * eps, x * (std::cos(g) * s) + y * (std::sin(g) * s) + n * std::sqrt(1 - u1), tm, uu, ww, true) < 0) return;
      }
      t[j] = 1;
    });
  }
  return r;
}

// ---- Salida -----------------------------------------------------------------------------------------------
struct Flujo {
  std::vector<u8> b;
  void u32_(u32 x) { for (int s = 0; s < 32; s += 8) b.push_back(u8(x >> s)); }
  // Cada canal va seguido y en diferencias: así gzip lo deja en la mitad.
  template <class T> void canal(const std::vector<T>& v) {
    T ant = 0;
    std::vector<u8> hi;
    for (T x : v) { T d = T(x - ant); ant = x; b.push_back(u8(d)); if (sizeof(T) == 2) hi.push_back(u8(u32(d) >> 8)); }
    b.insert(b.end(), hi.begin(), hi.end());
  }
};
