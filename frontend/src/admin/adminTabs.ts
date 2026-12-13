export type AdminTabId =
  | 'inicio'
  | 'inventario'
  | 'ventas'
  | 'tac'
  | 'reservas'
  | 'vendedores'
  | 'analista'
  | 'usuarios';

export const ADMIN_TABS: { id: AdminTabId; label: string }[] = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'inventario', label: 'Inventario' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'tac', label: 'Control TAC' },
  { id: 'reservas', label: 'Reservas' },
  { id: 'vendedores', label: 'Vendedores' },
  { id: 'analista', label: 'Análisis predictivo' },
  { id: 'usuarios', label: 'Usuarios' },
];
