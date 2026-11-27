import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './main-layout.html'
})
export class MainLayout {
  private authService = inject(AuthService);

  nombreUsuario = this.authService.getNombre() || 'Usuario';
  rolUsuario = this.authService.getRol();

  logout(): void {
    this.authService.logout();
  }
}