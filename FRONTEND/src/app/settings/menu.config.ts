import { style } from "@angular/animations";

export const MENU_CONFIG = [
  {
    title: 'Inicio',
    icon: 'bi bi-house text-primary',
    route: '/',
  },
  {
    title: 'ATS',
    img: '/assets/images/ats.png',
    route: '//ats',
    permission: 51,
  },
  {
    title: 'Cuentas por Pagar',
    icon: 'bi bi-wallet2 text-primary',
    submenus: [
      { title: 'Autorización de Pagos', route: '/aut-pagos', permission: 54 },
    ]
  },
  {
    title: 'Orden de Pago',
    icon: 'bi bi-file-earmark-text text-primary',
    submenus: [
      { title: 'Tipo de Pago', route: '/orden-pago', permission: 50 },
      { title: 'Cheques', route: '/ordp-cheques', permission: 50 },
      { title: 'Transferencias', route: '/ordp-transferencias', permission: 52 },
    ]
  },
  // {
  //   title: 'Sistemas',
  //   img: '/assets/images/sistemas.png',
  //   submenus: [
  //     { title: 'Inventario', route: '/sist-inventario',  permission: 53 },
  //     { title: 'Suministros', route: '/sis-suministros',  permission: 53 },
  //   ]
  // },
  {
    title: 'Gestión de Usuarios',
    icon: 'bi bi-people text-primary',
    route: '//usuario',
    permission: 53,
  },
];
