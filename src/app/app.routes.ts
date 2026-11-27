import { Routes } from '@angular/router';
import { Login } from './features/login/login';
import { MainLayout } from './layout/main-layout/main-layout';
import { Dashboard } from './features/dashboard/dashboard';
import { Inventory } from './features/inventory/inventory';
import { Sales } from './features/sales/sales';
import { Reports } from './features/reports/reports';
import { authGuard } from './core/guards/auth-guard';
import { roleGuard } from './core/guards/role-guard';
import { Users } from './features/users/users';
export const routes: Routes = [
  { path: 'login', component: Login },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', component: Dashboard },
      { path: 'inventario', component: Inventory },
      { path: 'ventas', component: Sales },
      { path: 'reportes', component: Reports, canActivate: [roleGuard], data: { roles: ['ADMIN'] } },
      { path: 'usuarios', component: Users, canActivate: [roleGuard], data: { roles: ['ADMIN'] } },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '**', redirectTo: 'login' }
];