"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  precio: string | number;
  tallas: string;
  colores?: string; // Opcional: ej. "Negro, Beige, Rojo" o "#18181b:Negro,#d6d3d1:Beige"
  imagen_url: string;
  imagenes?: string[]; // Opcional: arreglo de URLs extra desde la API
}

interface ItemCarrito {
  producto_id: number;
  nombre: string;
  talla: string;
  color: string;
  precio: number;
  cantidad: number;
}

interface OpcionColor {
  nombre: string;
  hex: string;
}

const COLORES_BASE: Record<string, string> = {
  negro: "#18181b",
  blanco: "#f4f4f5",
  beige: "#d6c7b2",
  camel: "#c19a6b",
  cafe: "#6b4423",
  café: "#6b4423",
  rojo: "#dc2626",
  vino: "#7f1d1d",
  rosa: "#f472b6",
  gris: "#71717a",
  verde: "#15803d",
  azul: "#2563eb",
};

function parsearColores(raw?: string): OpcionColor[] {
  if (!raw || !raw.trim()) {
    return [
      { nombre: "Negro", hex: "#18181b" },
      { nombre: "Beige", hex: "#d6c7b2" },
      { nombre: "Rojo", hex: "#dc2626" },
    ];
  }
  return raw
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean)
    .map((parte) => {
      const [hexParte, nombreParte] = parte.split(":").map((s) => s.trim());
      if (nombreParte && hexParte.startsWith("#")) {
        return { nombre: nombreParte, hex: hexParte };
      }
      const clave = parte.toLowerCase();
      return {
        nombre: parte,
        hex: COLORES_BASE[clave] || "#3f3f46",
      };
    });
}

function obtenerGaleria(prod: Producto): string[] {
  const extras = Array.isArray(prod.imagenes) ? prod.imagenes : [];
  const lista = [prod.imagen_url, ...extras].filter(Boolean);
  return Array.from(new Set(lista));
}

export default function CatalogoPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [favoritos, setFavoritos] = useState<Record<number, boolean>>({});
  const [tallaActiva, setTallaActiva] = useState<Record<number, string>>({});
  const [colorActivo, setColorActivo] = useState<Record<number, string>>({});
  const [productoModal, setProductoModal] = useState<Producto | null>(null);
  const [fotoModalIdx, setFotoModalIdx] = useState(0);

  const [busqueda, setBusqueda] = useState("");
  const [tallaFiltro, setTallaFiltro] = useState("ALL");
  const [bolsaAbierta, setBolsaAbierta] = useState(false);
  const [cliente, setCliente] = useState({
    nombre: "",
    telefono: "",
    direccion: "",
  });
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getProductos()
      .then((data: Producto[]) => {
        setProductos(data);
        const tallasIni: Record<number, string> = {};
        const coloresIni: Record<number, string> = {};
        data.forEach((p) => {
          const primeraTalla = p.tallas.split(",")[0]?.trim();
          if (primeraTalla) tallasIni[p.id] = primeraTalla;
          const primerColor = parsearColores(p.colores)[0]?.nombre;
          if (primerColor) coloresIni[p.id] = primerColor;
        });
        setTallaActiva(tallasIni);
        setColorActivo(coloresIni);
      })
      .catch(() => setError("No se pudieron cargar los productos."))
      .finally(() => setLoading(false));
  }, []);

  const tallasDisponibles = useMemo(() => {
    const setTallas = new Set<string>();
    productos.forEach((p) => {
      p.tallas
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((t) => setTallas.add(t));
    });
    return ["ALL", ...Array.from(setTallas)];
  }, [productos]);

  const abrirModalProducto = (prod: Producto) => {
    setProductoModal(prod);
    setFotoModalIdx(0);
    if (!tallaActiva[prod.id]) {
      const primera = prod.tallas.split(",")[0]?.trim() || "M";
      setTallaActiva((prev) => ({ ...prev, [prod.id]: primera }));
    }
    if (!colorActivo[prod.id]) {
      const primerColor = parsearColores(prod.colores)[0]?.nombre || "Negro";
      setColorActivo((prev) => ({ ...prev, [prod.id]: primerColor }));
    }
  };

  const toggleFavorito = (id: number) => {
    setFavoritos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const agregarAlCarrito = (
    prod: Producto,
    tallaElegida?: string,
    colorElegido?: string
  ) => {
    const talla =
      tallaElegida ||
      tallaActiva[prod.id] ||
      prod.tallas.split(",")[0]?.trim() ||
      "M";
    const color =
      colorElegido ||
      colorActivo[prod.id] ||
      parsearColores(prod.colores)[0]?.nombre ||
      "Negro";
    const precioNum = Number(prod.precio);
    setMensaje("");

    setCarrito((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.producto_id === prod.id &&
          item.talla === talla &&
          item.color === color
      );
      if (idx > -1) {
        const copia = [...prev];
        copia[idx] = { ...copia[idx], cantidad: copia[idx].cantidad + 1 };
        return copia;
      }
      return [
        ...prev,
        {
          producto_id: prod.id,
          nombre: prod.nombre,
          talla,
          color,
          precio: precioNum,
          cantidad: 1,
        },
      ];
    });
  };

  const cambiarCantidad = (index: number, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((item, idx) =>
          idx === index ? { ...item, cantidad: item.cantidad + delta } : item
        )
        .filter((item) => item.cantidad > 0)
    );
  };

  const productosFiltrados = useMemo(() => {
    return productos.filter((prod) => {
      const coincideTexto =
        prod.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        prod.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
        (prod.colores || "").toLowerCase().includes(busqueda.toLowerCase());
      const tallasProd = prod.tallas
        .split(",")
        .map((t) => t.trim().toUpperCase());
      const coincideTalla =
        tallaFiltro === "ALL" || tallasProd.includes(tallaFiltro.toUpperCase());
      return coincideTexto && coincideTalla;
    });
  }, [productos, busqueda, tallaFiltro]);

  const totalPrendas = carrito.reduce((acc, item) => acc + item.cantidad, 0);
  const totalPedido = carrito.reduce(
    (acc, item) => acc + item.precio * item.cantidad,
    0
  );

  const enviarPedido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (carrito.length === 0) return;

    setEnviando(true);
    setError("");
    setMensaje("");

    try {
      await api.crearPedido({
        cliente_nombre: cliente.nombre,
        cliente_telefono: cliente.telefono,
        cliente_direccion: cliente.direccion,
        items: carrito,
        total: totalPedido,
      });

      setMensaje("¡Pedido enviado! Pronto nos pondremos en contacto contigo.");
      setCarrito([]);
      setBolsaAbierta(false);
      setCliente({ nombre: "", telefono: "", direccion: "" });
    } catch {
      setError("No se pudo enviar el pedido. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  const galeriaModal = productoModal ? obtenerGaleria(productoModal) : [];
  const coloresModal = productoModal
    ? parsearColores(productoModal.colores)
    : [];
  const tallasModal = productoModal
    ? productoModal.tallas
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-zinc-900 pb-24">
      {/* Header limpio */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-zinc-900 text-lime-300 flex items-center justify-center text-xs font-bold">
              D&apos;C
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight leading-none">
                D&apos;Clarise Store
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Nuevos Lanzamientos 2026
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setBolsaAbierta((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-xs sm:text-sm font-medium text-zinc-800 transition cursor-pointer"
            >
              Bolsa ({totalPrendas})
            </button>
            <Link
              href="/login"
              className="px-3.5 py-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-medium transition"
            >
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {/* Buscador y chips dinámicos de talla */}
        <section className="mb-6 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                placeholder="Buscar prenda, color o estilo..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full px-4 py-2.5 rounded-full bg-white border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {tallasDisponibles.map((tallaKey) => {
                const activo = tallaFiltro === tallaKey;
                return (
                  <button
                    key={tallaKey}
                    type="button"
                    onClick={() => setTallaFiltro(tallaKey)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      activo
                        ? "bg-zinc-900 text-white"
                        : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100"
                    }`}
                  >
                    {tallaKey === "ALL" ? "Todas" : tallaKey}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Banner promocional */}
          <div className="rounded-3xl bg-zinc-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-lime-400 text-zinc-950 mb-2">
                Colección 2026
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Special For You · Prendas esenciales
              </h1>
              <p className="text-xs sm:text-sm text-zinc-300 mt-1">
                Toca una prenda para ver más detalles, fotos y colores, o usa{" "}
                <strong className="text-lime-300">+</strong> para sumar a tu bolsa.
              </p>
            </div>
            {carrito.length > 0 && (
              <button
                type="button"
                onClick={() => setBolsaAbierta(true)}
                className="px-4 py-2 rounded-full bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer"
              >
                Ver pedido (${totalPedido.toLocaleString("es-MX")})
              </button>
            )}
          </div>
        </section>

        {/* Mensajes */}
        {mensaje && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {mensaje}
          </div>
        )}
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            {error}
          </div>
        )}

        {/* Layout principal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div
            className={
              bolsaAbierta && carrito.length > 0
                ? "lg:col-span-8"
                : "lg:col-span-12"
            }
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-zinc-900">
                Special For You
              </h2>
              <span className="text-xs text-zinc-400">
                {productosFiltrados.length}{" "}
                {productosFiltrados.length === 1 ? "prenda" : "prendas"}
              </span>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-72 rounded-3xl bg-zinc-200/70 animate-pulse"
                  />
                ))}
              </div>
            ) : productosFiltrados.length === 0 ? (
              <div className="rounded-3xl bg-white border border-zinc-200 p-10 text-center text-zinc-500 text-sm">
                No hay prendas que coincidan con tu búsqueda.
              </div>
            ) : (
              <div
                className={`grid grid-cols-2 md:grid-cols-3 ${
                  bolsaAbierta && carrito.length > 0
                    ? "lg:grid-cols-3"
                    : "lg:grid-cols-4"
                } gap-4 sm:gap-5`}
              >
                {productosFiltrados.map((prod) => {
                  const tallasLista = prod.tallas
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);
                  const seleccionada =
                    tallaActiva[prod.id] || tallasLista[0] || "M";
                  const coloresLista = parsearColores(prod.colores);
                  const colorSel =
                    colorActivo[prod.id] || coloresLista[0]?.nombre || "Negro";
                  const esFav = !!favoritos[prod.id];

                  return (
                    <article
                      key={prod.id}
                      onClick={() => abrirModalProducto(prod)}
                      className="group rounded-3xl bg-white border border-zinc-200/80 hover:border-zinc-300 p-3 flex flex-col justify-between transition shadow-2xs hover:shadow-sm cursor-pointer"
                    >
                      <div>
                        {/* Imagen con botón de favorito */}
                        <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-zinc-100 mb-3">
                          <img
                            src={prod.imagen_url}
                            alt={prod.nombre}
                            className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                          />
                          <button
                            type="button"
                            aria-label="Guardar favorito"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorito(prod.id);
                            }}
                            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-2xs transition hover:scale-105 cursor-pointer"
                          >
                            <span
                              className={`text-sm leading-none ${
                                esFav ? "text-rose-500" : "text-zinc-400"
                              }`}
                            >
                              {esFav ? "♥" : "♡"}
                            </span>
                          </button>
                        </div>

                        {/* Tallas compactas */}
                        <div
                          className="flex items-center gap-1 mb-2 flex-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {tallasLista.map((talla) => {
                            const activa = seleccionada === talla;
                            return (
                              <button
                                key={talla}
                                type="button"
                                onClick={() =>
                                  setTallaActiva((prev) => ({
                                    ...prev,
                                    [prod.id]: talla,
                                  }))
                                }
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                                  activa
                                    ? "bg-zinc-900 text-white"
                                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70"
                                }`}
                              >
                                {talla}
                              </button>
                            );
                          })}
                        </div>

                        <h3 className="text-sm font-semibold text-zinc-900 truncate">
                          {prod.nombre}
                        </h3>
                        {prod.descripcion && (
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            {prod.descripcion}
                          </p>
                        )}
                      </div>

                      {/* Precio + botón + verde lima */}
                      <div className="mt-3 pt-2 flex items-center justify-between gap-2">
                        <span className="text-sm sm:text-base font-bold text-zinc-900">
                          ${Number(prod.precio).toLocaleString("es-MX")}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            agregarAlCarrito(prod, seleccionada, colorSel);
                            setBolsaAbierta(true);
                          }}
                          title={`Agregar ${prod.nombre} (${seleccionada}, ${colorSel})`}
                          className="w-8 h-8 rounded-full bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-lg flex items-center justify-center transition cursor-pointer shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Panel de Bolsa y Pedido */}
          {bolsaAbierta && carrito.length > 0 && (
            <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-3xl bg-white border border-zinc-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-100">
                <div>
                  <h3 className="text-base font-bold text-zinc-900">
                    Tu Bolsa
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {totalPrendas} {totalPrendas === 1 ? "prenda" : "prendas"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBolsaAbierta(false)}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  Ocultar
                </button>
              </div>

              <ul className="space-y-2 mb-4 max-h-60 overflow-y-auto pr-1">
                {carrito.map((item, idx) => (
                  <li
                    key={`${item.producto_id}-${item.talla}-${item.color}`}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#F6F7F8] px-3 py-2 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 truncate">
                        {item.nombre}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Talla {item.talla} · {item.color} · $
                        {(item.precio * item.cantidad).toLocaleString("es-MX")}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(idx, -1)}
                        className="w-6 h-6 rounded-full bg-white border border-zinc-200 text-xs font-bold hover:bg-zinc-100 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-5 text-center text-xs font-bold">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(idx, 1)}
                        className="w-6 h-6 rounded-full bg-white border border-zinc-200 text-xs font-bold hover:bg-zinc-100 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <form onSubmit={enviarPedido} className="space-y-2.5">
                <input
                  required
                  placeholder="Tu nombre completo"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F6F7F8] border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 focus:bg-white"
                  value={cliente.nombre}
                  onChange={(e) =>
                    setCliente({ ...cliente, nombre: e.target.value })
                  }
                />
                <input
                  required
                  placeholder="WhatsApp / Teléfono"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F6F7F8] border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 focus:bg-white"
                  value={cliente.telefono}
                  onChange={(e) =>
                    setCliente({ ...cliente, telefono: e.target.value })
                  }
                />
                <textarea
                  rows={2}
                  placeholder="Dirección de envío"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F6F7F8] border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 focus:bg-white resize-none"
                  value={cliente.direccion}
                  onChange={(e) =>
                    setCliente({ ...cliente, direccion: e.target.value })
                  }
                />

                <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-sm font-bold text-zinc-900">
                  <span>Total</span>
                  <span>${totalPedido.toLocaleString("es-MX")}</span>
                </div>

                <button
                  type="submit"
                  disabled={enviando}
                  className="w-full mt-1 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {enviando ? "Enviando..." : "Confirmar Pedido"}
                </button>
              </form>
            </aside>
          )}
        </div>
      </main>

      {/* Modal de detalle de producto */}
      {productoModal && (
        <div
          onClick={() => setProductoModal(null)}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-3xl bg-white border border-zinc-200 overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-2 max-h-[90vh] overflow-y-auto"
          >
            {/* Galería de imágenes */}
            <div className="bg-zinc-100 p-4 flex flex-col justify-between gap-3">
              <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-white">
                <img
                  src={galeriaModal[fotoModalIdx] || productoModal.imagen_url}
                  alt={productoModal.nombre}
                  className="h-full w-full object-cover"
                />
              </div>

              {galeriaModal.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {galeriaModal.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setFotoModalIdx(idx)}
                      className={`w-14 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        fotoModalIdx === idx
                          ? "border-zinc-900"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={url}
                        alt={`${productoModal.nombre} vista ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Información, tallas y colores */}
            <div className="p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Detalle de prenda
                    </span>
                    <h3 className="text-xl font-bold text-zinc-900 mt-0.5">
                      {productoModal.nombre}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProductoModal(null)}
                    aria-label="Cerrar modal"
                    className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-sm flex items-center justify-center cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                </div>

                <p className="text-2xl font-bold text-zinc-900 mt-3">
                  ${Number(productoModal.precio).toLocaleString("es-MX")}
                </p>

                <p className="text-sm text-zinc-600 mt-3 leading-relaxed">
                  {productoModal.descripcion ||
                    "Prenda seleccionada de la colección actual."}
                </p>

                {/* Selector de color */}
                <div className="mt-5">
                  <p className="text-xs font-semibold text-zinc-700 mb-2">
                    Color:{" "}
                    <span className="text-zinc-900 font-bold">
                      {colorActivo[productoModal.id] ||
                        coloresModal[0]?.nombre ||
                        "Negro"}
                    </span>
                  </p>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {coloresModal.map((c) => {
                      const actual =
                        (colorActivo[productoModal.id] ||
                          coloresModal[0]?.nombre) === c.nombre;
                      return (
                        <button
                          key={c.nombre}
                          type="button"
                          onClick={() =>
                            setColorActivo((prev) => ({
                              ...prev,
                              [productoModal.id]: c.nombre,
                            }))
                          }
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition cursor-pointer ${
                            actual
                              ? "border-zinc-900 bg-zinc-900 text-white"
                              : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.nombre}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selector de talla */}
                <div className="mt-5">
                  <p className="text-xs font-semibold text-zinc-700 mb-2">
                    Talla:
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    {tallasModal.map((talla) => {
                      const activa =
                        (tallaActiva[productoModal.id] || tallasModal[0]) ===
                        talla;
                      return (
                        <button
                          key={talla}
                          type="button"
                          onClick={() =>
                            setTallaActiva((prev) => ({
                              ...prev,
                              [productoModal.id]: talla,
                            }))
                          }
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                            activa
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                          }`}
                        >
                          {talla}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleFavorito(productoModal.id)}
                  className="px-4 py-2.5 rounded-full border border-zinc-200 hover:bg-zinc-50 text-sm font-semibold cursor-pointer"
                >
                  {favoritos[productoModal.id] ? "♥ Guardado" : "♡ Guardar"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    agregarAlCarrito(
                      productoModal,
                      tallaActiva[productoModal.id] || tallasModal[0] || "M",
                      colorActivo[productoModal.id] ||
                        coloresModal[0]?.nombre ||
                        "Negro"
                    );
                    setProductoModal(null);
                    setBolsaAbierta(true);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-lime-400 hover:bg-lime-300 text-zinc-950 text-sm font-bold transition cursor-pointer"
                >
                  Agregar a la bolsa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barra flotante inferior cuando hay prendas en bolsa */}
      {carrito.length > 0 && !bolsaAbierta && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md rounded-full bg-zinc-900 text-white px-5 py-3 shadow-lg flex items-center justify-between">
          <div className="text-xs sm:text-sm">
            <span className="font-bold text-lime-300">{totalPrendas}</span>{" "}
            prendas ·{" "}
            <span className="font-bold">
              ${totalPedido.toLocaleString("es-MX")}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBolsaAbierta(true)}
            className="px-4 py-1.5 rounded-full bg-lime-400 text-zinc-950 text-xs font-bold hover:bg-lime-300 transition cursor-pointer"
          >
            Completar pedido
          </button>
        </div>
      )}
    </div>
  );
}