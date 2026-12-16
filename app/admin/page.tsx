"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, clearAdminToken } from "@/lib/api";

interface PedidoItem {
  producto_id: number;
  nombre: string;
  talla: string;
  precio: number;
  cantidad: number;
}

type EstadoPedido = "PENDIENTE" | "PAGADO" | "ENVIADO" | "CANCELADO";

interface Pedido {
  id: number;
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_direccion: string;
  items: PedidoItem[];
  total: string | number;
  estado: EstadoPedido;
  creado_en: string;
}

const ESTILO_ESTADO: Record<EstadoPedido, string> = {
  PENDIENTE: "bg-amber-100 text-amber-900 border-amber-200",
  PAGADO: "bg-emerald-100 text-emerald-900 border-emerald-200",
  ENVIADO: "bg-sky-100 text-sky-900 border-sky-200",
  CANCELADO: "bg-rose-100 text-rose-900 border-rose-200",
};

export default function AdminPedidosPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<"TODOS" | EstadoPedido>("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  const cargarPedidos = async () => {
    setError("");
    try {
      const { unauthorized, data } = await api.getPedidos();
      if (unauthorized) {
        router.push("/login");
        return;
      }
      setPedidos(data);
    } catch {
      setError("No se pudieron cargar los pedidos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarPedidos();
  }, []);

  const cambiarEstado = async (id: number, nuevoEstado: string) => {
    try {
      await api.actualizarEstadoPedido(id, nuevoEstado);
      await cargarPedidos();
    } catch {
      setError("No se pudo actualizar el estado del pedido.");
    }
  };

  const cerrarSesion = () => {
    clearAdminToken();
    router.push("/login");
  };

  const pedidosFiltrados = useMemo(() => {
    return pedidos.filter((p) => {
      const coincideEstado =
        filtroEstado === "TODOS" || p.estado === filtroEstado;
      const texto = busqueda.trim().toLowerCase();
      const coincideTexto =
        !texto ||
        p.cliente_nombre.toLowerCase().includes(texto) ||
        p.cliente_telefono.toLowerCase().includes(texto) ||
        String(p.id).includes(texto);
      return coincideEstado && coincideTexto;
    });
  }, [pedidos, filtroEstado, busqueda]);

  const metricas = useMemo(() => {
    const pendientes = pedidos.filter((p) => p.estado === "PENDIENTE").length;
    const ventasActivas = pedidos
      .filter((p) => p.estado !== "CANCELADO")
      .reduce((acc, p) => acc + Number(p.total || 0), 0);
    return {
      totalPedidos: pedidos.length,
      pendientes,
      ventasActivas,
    };
  }, [pedidos]);

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-zinc-900 pb-14">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-zinc-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-zinc-900 text-lime-300 flex items-center justify-center text-xs font-bold">
              CV
            </span>
            <div>
              <p className="text-sm font-bold leading-none">Pedidos Admin</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Gestión de órdenes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-xs sm:text-sm font-medium text-zinc-800 transition"
            >
              Ver tienda
            </Link>
            <button
              type="button"
              onClick={cerrarSesion}
              className="px-3.5 py-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-medium transition cursor-pointer"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        {/* Tarjetas resumen */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="rounded-3xl bg-white border border-zinc-200/80 p-5 shadow-2xs">
            <p className="text-xs font-medium text-zinc-400">Total de pedidos</p>
            <p className="text-2xl font-bold text-zinc-900 mt-1">
              {metricas.totalPedidos}
            </p>
          </div>
          <div className="rounded-3xl bg-white border border-zinc-200/80 p-5 shadow-2xs">
            <p className="text-xs font-medium text-zinc-400">Pendientes</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">
              {metricas.pendientes}
            </p>
          </div>
          <div className="rounded-3xl bg-zinc-900 text-white p-5 shadow-2xs">
            <p className="text-xs font-medium text-zinc-400">
              Monto acumulado (no cancelado)
            </p>
            <p className="text-2xl font-bold text-lime-300 mt-1">
              ${metricas.ventasActivas.toLocaleString("es-MX")}
            </p>
          </div>
        </section>

        {/* Buscador y filtros por estado */}
        <section className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
          <input
            type="text"
            placeholder="Buscar por cliente, teléfono o # de pedido..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full sm:max-w-sm px-4 py-2.5 rounded-full bg-white border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 shadow-2xs"
          />

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { key: "TODOS", label: "Todos" },
                { key: "PENDIENTE", label: "Pendiente" },
                { key: "PAGADO", label: "Pagado" },
                { key: "ENVIADO", label: "Enviado" },
                { key: "CANCELADO", label: "Cancelado" },
              ] as const
            ).map((chip) => {
              const activo = filtroEstado === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setFiltroEstado(chip.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    activo
                      ? "bg-zinc-900 text-white"
                      : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            {error}
          </div>
        )}

        {/* Listado de pedidos */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-44 rounded-3xl bg-zinc-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : pedidosFiltrados.length === 0 ? (
          <div className="rounded-3xl bg-white border border-zinc-200 p-10 text-center text-zinc-500 text-sm">
            No hay pedidos que coincidan con el filtro seleccionado.
          </div>
        ) : (
          <div className="space-y-4">
            {pedidosFiltrados.map((p) => (
              <article
                key={p.id}
                className="rounded-3xl bg-white border border-zinc-200/90 p-5 sm:p-6 shadow-2xs flex flex-col md:flex-row md:items-start justify-between gap-5"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-zinc-100 text-zinc-900">
                      Pedido #{p.id}
                    </span>
                    <span
                      className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                        ESTILO_ESTADO[p.estado] ||
                        "bg-zinc-100 text-zinc-800 border-zinc-200"
                      }`}
                    >
                      {p.estado}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-zinc-900">
                      {p.cliente_nombre}
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-500">
                      Tel: {p.cliente_telefono}
                      {p.cliente_direccion ? ` · ${p.cliente_direccion}` : ""}
                    </p>
                  </div>

                  {/* Prendas del pedido */}
                  <div className="rounded-2xl bg-[#F6F7F8] p-3.5 space-y-1.5">
                    {p.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs sm:text-sm text-zinc-800"
                      >
                        <span>
                          <strong className="font-semibold">
                            {item.cantidad || 1}x
                          </strong>{" "}
                          {item.nombre}{" "}
                          <span className="text-zinc-500">
                            (Talla {item.talla})
                          </span>
                        </span>
                        <span className="font-medium">
                          $
                          {(
                            Number(item.precio) * (item.cantidad || 1)
                          ).toLocaleString("es-MX")}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="text-sm sm:text-base font-bold text-zinc-900">
                    Total:{" "}
                    <span>${Number(p.total).toLocaleString("es-MX")}</span>
                  </p>
                </div>

                {/* Selector de estado */}
                <div className="flex md:flex-col items-center md:items-end justify-between gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-zinc-100 shrink-0">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Estado
                  </label>
                  <select
                    value={p.estado}
                    onChange={(e) => cambiarEstado(p.id, e.target.value)}
                    className="px-3.5 py-2 rounded-2xl bg-[#F6F7F8] border border-zinc-200 text-xs sm:text-sm font-semibold text-zinc-900 focus:outline-none focus:border-zinc-900 cursor-pointer"
                  >
                    <option value="PENDIENTE">Pendiente</option>
                    <option value="PAGADO">Pagado</option>
                    <option value="ENVIADO">Enviado</option>
                    <option value="CANCELADO">Cancelado</option>
                  </select>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}