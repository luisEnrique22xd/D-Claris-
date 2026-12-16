const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("admin_token");
}

export function setAdminToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem("admin_token", token);
}

export function clearAdminToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("admin_token");
}

async function request(endpoint: string, options: RequestInit = {}, auth = false) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (auth) {
    const token = getAdminToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  return res;
}

export const api = {
  // Catálogo público
  getProductos: async () => {
    const res = await request("/productos/");
    if (!res.ok) throw new Error("Error al cargar productos");
    return res.json();
  },

  // Crear pedido desde el catálogo público
  crearPedido: async (payload: {
    cliente_nombre: string;
    cliente_telefono: string;
    cliente_direccion: string;
    items: any[];
    total: number;
  }) => {
    const res = await request("/pedidos/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Error al enviar el pedido");
    return res.json();
  },

  // Login de administrador (JWT)
  loginAdmin: async (username: string, password: string) => {
    const res = await request("/token/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setAdminToken(data.access);
    return data;
  },

  // Panel admin: listar pedidos
  getPedidos: async () => {
    const res = await request("/pedidos/", {}, true);
    if (res.status === 401) return { unauthorized: true, data: [] };
    if (!res.ok) throw new Error("Error al cargar pedidos");
    return { unauthorized: false, data: await res.json() };
  },

  // Panel admin: actualizar estado del pedido
  actualizarEstadoPedido: async (id: number, estado: string) => {
    const res = await request(
      `/pedidos/${id}/`,
      {
        method: "PATCH",
        body: JSON.stringify({ estado }),
      },
      true
    );
    if (!res.ok) throw new Error("Error al actualizar estado");
    return res.json();
  },
};