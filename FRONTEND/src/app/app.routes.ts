import { Routes } from '@angular/router';
import { MainComponent } from './index/main/main.component';
import { LoginComponent } from './auth/login/login.component';
import { AuthGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: MainComponent,
    canActivate: [AuthGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./component/menu/menu.component').then(m => m.MenuComponent),
        data: { title: 'Menu' }
      },
      {
        path: 'aut-pagos',
        loadComponent: () => import('./component/aut-pagos/aut-pagos.component').then(m => m.AutPagosComponent),
        data: { title: 'Aut. Pagos' }
      },
      {
        path: 'ordp-cheques',
        loadComponent: () => import('./component/ordp-cheques/ordp-cheques.component').then(m => m.OrdpChequesComponent),
        data: { title: 'Ordp-Cheques' }
      },
      {
        path: 'ordp-transferencias',
        loadComponent: () => import('./component/ordp-transferencias/ordp-transferencias.component').then(m => m.OrdpTransferenciasComponent),
        data: { title: 'Ordp-Transferencias' }
      },
      {
        path: 'orden-pago',
        loadComponent: () => import('./component/orden-pago/orden-pago.component').then(m => m.OrdenPagoComponent),
        data: { title: 'Orden de Pago' }
      },
      {
        path: 'ats',
        loadComponent: () => import('./component/ats/ats.component').then(m => m.AtsComponent),
        data: { title: 'ATS' }
      },
      {
        path: 'usuario',
        loadComponent: () => import('./component/usuario/usuario.component').then(m => m.UsuarioComponent),
        data: { title: 'Usuarios' }
      },
      // {
      //   path: 'sist-inventario',
      //   loadComponent: () => import('./component/sist-inventario/sist-inventario.component').then(m => m.SistemasComponent),
      //   data: { title: 'Inventario de Equipos' }
      // },
      // {
      //   path: 'sis-inventario',
      //   redirectTo: 'sist-inventario',
      //   pathMatch: 'full'
      // },
      // {
      //   path: 'sistemas',
      //   redirectTo: 'sist-inventario',
      //   pathMatch: 'full'
      // }
    ]
  },
  {
    path: '**',
    loadComponent: () => import('./shared/not-found/not-found.component').then(m => m.NotFoundComponent),
    data: { title: 'Página no encontrada' }
  }
];
