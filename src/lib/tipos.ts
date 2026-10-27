export type Producto = {
  id: number;
  nombre: string;
  categoria: string;
  precio: number;
  activo: boolean;
};

export type PedidoItem = {
  id?: number;
  pedido_id?: number;
  producto_id: number | null;
  nombre: string;
  precio: number;
  cantidad: number;
};

export type Pedido = {
  id: number;
  cliente_nombre: string;
  cliente_telefono: string | null;
  fecha_entrega: string; // YYYY-MM-DD
  hora_entrega: string | null; // HH:MM:SS
  descripcion: string | null;
  mensaje_torta: string | null;
  notas: string | null;
  total: number;
  adelanto: number;
  paso: number;
  cancelado: boolean;
  fecha_cambiada: boolean;
  timer_fin: string | null;
  timer_nombre: string | null;
  created_at: string;
  pedido_items?: PedidoItem[];
};

export type CambioFecha = {
  id: number;
  pedido_id: number;
  fecha_anterior: string;
  hora_anterior: string | null;
  fecha_nueva: string;
  hora_nueva: string | null;
  created_at: string;
};

export type Audio = {
  id: number;
  pedido_id: number;
  ruta: string;
  nombre: string | null;
  created_at: string;
};

export type Compra = {
  id: number;
  texto: string;
  comprado: boolean;
  pedido_id: number | null;
  created_at: string;
};

export type Foto = {
  id: number;
  pedido_id: number;
  ruta: string;
  created_at: string;
};

/** Ingrediente para UNA unidad del producto. */
export type Ingrediente = {
  id: number;
  producto_id: number;
  nombre: string;
  cantidad: number;
  unidad: string;
};

export type Ajuste = {
  clave: string;
  valor: string;
};
