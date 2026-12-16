"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCargando(true);

    try {
      const data = await api.loginAdmin(username, password);
      if (data) {
        router.push("/admin");
      } else {
        setError("Usuario o contraseña incorrectos.");
      }
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-zinc-900 flex flex-col">
      {/* Header minimalista */}
      <header className="bg-white/90 backdrop-blur-md border-b border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-zinc-900 text-lime-300 flex items-center justify-center text-xs font-bold">
              CV
            </span>
            <span className="text-sm font-bold tracking-tight">
              Studio Store
            </span>
          </Link>

          <Link
            href="/"
            className="text-xs sm:text-sm font-medium text-zinc-600 hover:text-zinc-900 transition"
          >
            ← Volver al catálogo
          </Link>
        </div>
      </header>

      {/* Tarjeta de acceso */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl bg-white border border-zinc-200/90 p-7 sm:p-8 shadow-sm">
          <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-lime-300/70 text-zinc-950 mb-3">
            Gestión interna
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Panel de Administrador
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1 mb-6">
            Inicia sesión con tu cuenta de Django para revisar y actualizar pedidos.
          </p>

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Usuario
              </label>
              <input
                type="text"
                placeholder="admin"
                required
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F7F8] border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 focus:bg-white transition"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Contraseña
              </label>
              <input
                type="password"
                placeholder="••••••••"
                required
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F7F8] border border-zinc-200 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 focus:bg-white transition"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="w-full mt-2 py-3 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
            >
              {cargando ? "Verificando..." : "Entrar al panel"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}