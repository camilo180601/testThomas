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
  template: `
    <mat-sidenav-container class="shell">
      <mat-sidenav #drawer [mode]="isHandset() ? 'over' : 'side'" [opened]="!isHandset()" class="sidenav">
        <div class="brand"><mat-icon>storefront</mat-icon> E-Commerce</div>
        <mat-nav-list>
          @for (item of menu(); track item.path) {
            <a mat-list-item [routerLink]="item.path" routerLinkActive="active-link"
               (click)="isHandset() && drawer.close()">
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content>
        <mat-toolbar class="topbar">
          @if (isHandset()) {
            <button mat-icon-button (click)="drawer.toggle()" aria-label="Menú"><mat-icon>menu</mat-icon></button>
          }
          <span class="spacer"></span>
          <button mat-button [matMenuTriggerFor]="userMenu">
            <mat-icon>account_circle</mat-icon>
            {{ auth.user()?.fullName }}
            <small class="role">({{ auth.isAdmin() ? 'Administrador' : 'Cliente' }})</small>
          </button>
          <mat-menu #userMenu="matMenu">
            <button mat-menu-item (click)="auth.logout()"><mat-icon>logout</mat-icon> Cerrar sesión</button>
          </mat-menu>
        </mat-toolbar>
        <main class="content"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    .shell { height: 100vh; }
    .sidenav { width: 240px; border-right: 1px solid var(--mat-sys-outline-variant); }
    .brand { display: flex; align-items: center; gap: 8px; padding: 20px 16px; font-size: 1.2rem; font-weight: 600;
      color: var(--mat-sys-primary); }
    .active-link { background: var(--mat-sys-secondary-container); }
    .topbar { position: sticky; top: 0; z-index: 2; background: var(--mat-sys-surface-container-low); }
    .spacer { flex: 1; }
    .role { opacity: .7; margin-left: 4px; }
    .content { padding: 24px; max-width: 1400px; margin: 0 auto; }
  `,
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
