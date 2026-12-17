"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

interface ImagenProducto {
  id: number;
  color: string;
  imagen_url: string;
  orden: number;
}

interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  precio: string | number;
  tallas: string;
  colores?: string;
  imagen_url: string;
  imagenes_extra?: ImagenProducto[];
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
  negro: "#1c1917",
  blanco: "#fafaf9",
  beige: "#d6c7b2",
  camel: "#b68d5f",
  cafe: "#6b4423",
  café: "#6b4423",
  rojo: "#991b1b",
  vino: "#5c1a28",
  rosa: "#d8a0a8",
  gris: "#78716c",
  verde: "#3f5a46",
  azul: "#2b4560",
};

function parsearColores(raw?: string): OpcionColor[] {
  if (!raw || !raw.trim()) {
    return [
      { nombre: "Negro", hex: "#1c1917" },
      { nombre: "Beige", hex: "#d6c7b2" },
      { nombre: "Vino", hex: "#5c1a28" },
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
        hex: COLORES_BASE[clave] || "#57534e",
      };
    });
}

function obtenerGaleria(prod: Producto): { url: string; color: string }[] {
  const lista: { url: string; color: string }[] = [];

  if (prod.imagen_url) {
    lista.push({ url: prod.imagen_url, color: "" });
  }

  if (Array.isArray(prod.imagenes_extra)) {
    prod.imagenes_extra.forEach((img) => {
      if (img.imagen_url) {
        lista.push({ url: img.imagen_url, color: img.color || "" });
      }
    });
  }

  return lista;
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
      .catch(() => setError("No se pudieron cargar las prendas en este momento."))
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

      setMensaje("¡Gracias por tu pedido! En breve te confirmamos por WhatsApp.");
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
    <div className="min-h-screen bg-[#FAF9F7] text-stone-900 pb-24">
      {/* Barra superior editorial */}
      <header className="sticky top-0 z-30 bg-[#FAF9F7]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <span className="w-8 h-8 rounded-full border border-stone-900 text-stone-900 flex items-center justify-center text-[11px] font-serif tracking-wider group-hover:bg-stone-900 group-hover:text-stone-50 transition">
              D'C
            </span>
            <div className="leading-tight">
              <p className="text-sm font-serif font-semibold tracking-wide text-stone-900">
                D'Clarise
              </p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-stone-500">
                Boutique
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setBolsaAbierta(true)}
              className="px-4 py-1.5 rounded-full border border-stone-300 bg-white hover:border-stone-900 text-xs font-medium text-stone-800 transition cursor-pointer flex items-center gap-2"
            >
              <span>Bolsa</span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-stone-900 text-stone-50 text-[10px] font-semibold">
                {totalPrendas}
              </span>
            </button>
            <Link
              href="/login"
              className="hidden sm:inline-block px-4 py-1.5 rounded-full text-xs font-medium text-stone-600 hover:text-stone-900 transition"
            >
              Acceso
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
        {/* Encabezado limpio estilo boutique */}
        <section className="mb-8 text-center max-w-2xl mx-auto">
          <p className="text-[11px] uppercase tracking-[0.25em] text-stone-500 mb-2">
            Temporada 2026
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight text-stone-900">
            Prendas pensadas para acompañarte
          </h1>
          <p className="text-sm text-stone-500 mt-3 leading-relaxed">
            Explora el catálogo, selecciona una prenda para ver colores y tallas disponibles, y arma tu pedido directo.
          </p>
        </section>

        {/* Buscador y filtros */}
        <section className="mb-8 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between border-y border-stone-200/80 py-4">
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Buscar por nombre, color o estilo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full px-4 py-2 rounded-full bg-white border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-900 transition"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            {tallasDisponibles.map((tallaKey) => {
              const activo = tallaFiltro === tallaKey;
              return (
                <button
                  key={tallaKey}
                  type="button"
                  onClick={() => setTallaFiltro(tallaKey)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    activo
                      ? "bg-stone-900 text-stone-50"
                      : "bg-white text-stone-600 border border-stone-200 hover:border-stone-400"
                  }`}
                >
                  {tallaKey === "ALL" ? "Todas las tallas" : `Talla ${tallaKey}`}
                </button>
              );
            })}
          </div>
        </section>

        {/* Mensajes */}
        {mensaje && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium text-center">
            {mensaje}
          </div>
        )}
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-medium text-center">
            {error}
          </div>
        )}

        {/* Contador */}
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-medium uppercase tracking-[0.15em] text-stone-600">
            Colección actual
          </h2>
          <span className="text-xs text-stone-500">
            {productosFiltrados.length}{" "}
            {productosFiltrados.length === 1 ? "prenda" : "prendas"}
          </span>
        </div>

        {/* Cuadrícula de productos */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] rounded-2xl bg-stone-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-12 text-center text-stone-500 text-sm">
            No encontramos prendas con ese filtro. Prueba con otra talla o búsqueda.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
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
                  className="group flex flex-col cursor-pointer"
                >
                  {/* Imagen limpia */}
                  <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-stone-200/60 border border-stone-200/70 mb-3">
                    <img
                      src={prod.imagen_url}
                      alt={prod.nombre}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-700 ease-out"
                    />
                    <button
                      type="button"
                      aria-label="Guardar en favoritos"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorito(prod.id);
                      }}
                      className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-xs transition hover:scale-105 cursor-pointer"
                    >
                      <span
                        className={`text-sm leading-none ${
                          esFav ? "text-rose-600" : "text-stone-500"
                        }`}
                      >
                        {esFav ? "♥" : "♡"}
                      </span>
                    </button>

                    {/* Botón sutil en hover (desktop) */}
                    <div className="hidden sm:flex absolute inset-x-3 bottom-3 opacity-0 group-hover:opacity-100 transition duration-300">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          agregarAlCarrito(prod, seleccionada, colorSel);
                          setBolsaAbierta(true);
                        }}
                        className="w-full py-2 rounded-full bg-white/95 hover:bg-stone-900 hover:text-white text-stone-900 text-xs font-medium shadow-sm transition cursor-pointer"
                      >
                        + Agregar ({seleccionada})
                      </button>
                    </div>
                  </div>

                  {/* Info de la tarjeta */}
                  <div className="flex flex-col flex-1 justify-between gap-2 px-0.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-medium text-stone-900 line-clamp-1">
                          {prod.nombre}
                        </h3>
                        <span className="text-sm font-semibold text-stone-900 shrink-0">
                          ${Number(prod.precio).toLocaleString("es-MX")}
                        </span>
                      </div>

                      {prod.descripcion && (
                        <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">
                          {prod.descripcion}
                        </p>
                      )}
                    </div>

                    {/* Puntos de color discretos */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5">
                        {coloresLista.slice(0, 4).map((c) => (
                          <span
                            key={c.nombre}
                            title={c.nombre}
                            className="w-3 h-3 rounded-full border border-stone-300"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        {coloresLista.length > 4 && (
                          <span className="text-[10px] text-stone-400">
                            +{coloresLista.length - 4}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-stone-400 group-hover:text-stone-700 transition">
                        {tallasLista.slice(0, 3).join(" · ")}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Pie de página simple */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 mt-16 pt-8 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
        <p>© 2026 D'Clarise Boutique. Todos los derechos reservados.</p>
        <p>Envíos y atención personalizada por WhatsApp.</p>
      </footer>

      {/* Modal de detalle de producto */}
      {productoModal && (
        <div
          onClick={() => setProductoModal(null)}
          className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-3xl bg-[#FAF9F7] border border-stone-200 overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2 max-h-[90vh] overflow-y-auto"
          >
            {/* Galería */}
            <div className="bg-stone-100 p-4 flex flex-col gap-3">
              <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-white">
                <img
                  src={galeriaModal[fotoModalIdx]?.url || productoModal.imagen_url}
                  alt={productoModal.nombre}
                  className="h-full w-full object-cover"
                />
              </div>

              {galeriaModal.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {galeriaModal.map((item, idx) => (
                    <button
                      key={`${item.url}-${idx}`}
                      type="button"
                      onClick={() => setFotoModalIdx(idx)}
                      className={`w-14 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        fotoModalIdx === idx
                          ? "border-stone-900"
                          : "border-transparent opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={`${productoModal.nombre} vista ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Detalles */}
            <div className="p-6 sm:p-8 flex flex-col justify-between bg-white">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-stone-400">
                      D'Clarise
                    </p>
                    <h3 className="text-2xl font-serif font-medium text-stone-900 mt-1">
                      {productoModal.nombre}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProductoModal(null)}
                    aria-label="Cerrar"
                    className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm flex items-center justify-center cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                </div>

                <p className="text-2xl font-semibold text-stone-900 mt-4">
                  ${Number(productoModal.precio).toLocaleString("es-MX")}
                </p>

                <p className="text-sm text-stone-600 mt-4 leading-relaxed">
                  {productoModal.descripcion ||
                    "Prenda seleccionada de nuestra colección actual."}
                </p>

                {/* Selector de color */}
                <div className="mt-6">
                  <p className="text-xs uppercase tracking-[0.12em] text-stone-500 mb-2.5">
                    Color:{" "}
                    <span className="text-stone-900 font-semibold normal-case tracking-normal">
                      {colorActivo[productoModal.id] ||
                        coloresModal[0]?.nombre ||
                        "Negro"}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    {coloresModal.map((c) => {
                      const actual =
                        (colorActivo[productoModal.id] ||
                          coloresModal[0]?.nombre) === c.nombre;
                      return (
                        <button
                          key={c.nombre}
                          type="button"
                          onClick={() => {
                            setColorActivo((prev) => ({
                              ...prev,
                              [productoModal.id]: c.nombre,
                            }));
                            const idxColor = galeriaModal.findIndex(
                              (item) =>
                                item.color.trim().toLowerCase() ===
                                c.nombre.trim().toLowerCase()
                            );
                            if (idxColor !== -1) {
                              setFotoModalIdx(idxColor);
                            }
                          }}
                          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-medium transition cursor-pointer ${
                            actual
                              ? "border-stone-900 bg-stone-900 text-white"
                              : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.nombre}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selector de talla */}
                <div className="mt-6">
                  <p className="text-xs uppercase tracking-[0.12em] text-stone-500 mb-2.5">
                    Talla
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
                          className={`min-w-[44px] px-3.5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                            activa
                              ? "bg-stone-900 text-white"
                              : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                          }`}
                        >
                          {talla}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-5 border-t border-stone-100 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleFavorito(productoModal.id)}
                  className="px-4 py-3 rounded-full border border-stone-200 hover:border-stone-400 text-xs font-medium text-stone-700 cursor-pointer transition"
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
                  className="flex-1 py-3 px-5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-medium tracking-wide transition cursor-pointer"
                >
                  Agregar a la bolsa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer lateral de Bolsa */}
      {bolsaAbierta && (
        <div
          onClick={() => setBolsaAbierta(false)}
          className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-xs flex justify-end"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between p-6 overflow-y-auto"
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                <div>
                  <h3 className="text-lg font-serif font-medium text-stone-900">
                    Tu Bolsa
                  </h3>
                  <p className="text-xs text-stone-500">
                    {totalPrendas} {totalPrendas === 1 ? "prenda" : "prendas"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBolsaAbierta(false)}
                  className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {carrito.length === 0 ? (
                <p className="text-sm text-stone-500 text-center py-12">
                  Tu bolsa está vacía. Selecciona una prenda del catálogo para comenzar.
                </p>
              ) : (
                <ul className="space-y-3 my-5">
                  {carrito.map((item, idx) => (
                    <li
                      key={`${item.producto_id}-${item.talla}-${item.color}`}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF9F7] border border-stone-200/70 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-stone-900 truncate">
                          {item.nombre}
                        </p>
                        <p className="text-xs text-stone-500 mt-0.5">
                          Talla {item.talla} · {item.color} · $
                          {(item.precio * item.cantidad).toLocaleString("es-MX")}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(idx, -1)}
                          className="w-6 h-6 rounded-full bg-white border border-stone-300 text-xs hover:border-stone-900 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-xs font-semibold">
                          {item.cantidad}
                        </span>
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(idx, 1)}
                          className="w-6 h-6 rounded-full bg-white border border-stone-300 text-xs hover:border-stone-900 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {carrito.length > 0 && (
              <form
                onSubmit={enviarPedido}
                className="space-y-3 pt-4 border-t border-stone-200"
              >
                <input
                  required
                  placeholder="Nombre completo"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-900 focus:bg-white"
                  value={cliente.nombre}
                  onChange={(e) =>
                    setCliente({ ...cliente, nombre: e.target.value })
                  }
                />
                <input
                  required
                  placeholder="WhatsApp / Teléfono"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-900 focus:bg-white"
                  value={cliente.telefono}
                  onChange={(e) =>
                    setCliente({ ...cliente, telefono: e.target.value })
                  }
                />
                <textarea
                  rows={2}
                  placeholder="Dirección de envío"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F7] border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-900 focus:bg-white resize-none"
                  value={cliente.direccion}
                  onChange={(e) =>
                    setCliente({ ...cliente, direccion: e.target.value })
                  }
                />

                <div className="pt-2 flex items-center justify-between text-base font-semibold text-stone-900">
                  <span>Total estimado</span>
                  <span>${totalPedido.toLocaleString("es-MX")}</span>
                </div>

                <button
                  type="submit"
                  disabled={enviando}
                  className="w-full py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium transition disabled:opacity-50 cursor-pointer"
                >
                  {enviando ? "Enviando pedido..." : "Confirmar pedido"}
                </button>
              </form>
            )}
          </aside>
        </div>
      )}

      {/* Barra flotante inferior en móvil cuando hay prendas en bolsa */}
      {carrito.length > 0 && !bolsaAbierta && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md rounded-full bg-stone-900 text-white px-5 py-3 shadow-lg flex items-center justify-between">
          <div className="text-xs sm:text-sm">
            <span className="font-semibold">{totalPrendas}</span>{" "}
            {totalPrendas === 1 ? "prenda" : "prendas"} ·{" "}
            <span className="font-semibold">
              ${totalPedido.toLocaleString("es-MX")}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBolsaAbierta(true)}
            className="px-4 py-1.5 rounded-full bg-white text-stone-900 text-xs font-semibold hover:bg-stone-200 transition cursor-pointer"
          >
            Ver bolsa
          </button>
        </div>
      )}
    </div>
  );
}