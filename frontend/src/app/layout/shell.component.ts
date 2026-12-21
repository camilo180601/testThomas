import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../core/services/auth.service';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatToolbarModule, MatListModule,
    MatIconModule, MatButtonModule, MatMenuModule,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  readonly isHandset = toSignal(
    inject(BreakpointObserver).observe(Breakpoints.Handset).pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  private readonly items: NavItem[] = [
    { path: '/dashboard', label: 'Inicio', icon: 'dashboard' },
    { path: '/products', label: 'Productos', icon: 'inventory_2' },
    { path: '/orders', label: 'Órdenes', icon: 'receipt_long' },
    { path: '/inventory', label: 'Inventario', icon: 'warehouse', adminOnly: true },
    { path: '/users', label: 'Usuarios', icon: 'group', adminOnly: true },
    { path: '/reports', label: 'Reportes', icon: 'bar_chart', adminOnly: true },
    { path: '/discounts', label: 'Descuentos', icon: 'percent', adminOnly: true },
    { path: '/audit', label: 'Auditoría', icon: 'history', adminOnly: true },
  ];

  readonly menu = computed(() => this.items.filter((i) => !i.adminOnly || this.auth.isAdmin()));
}
