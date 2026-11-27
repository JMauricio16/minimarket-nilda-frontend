import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  private readonly LOCK_STORAGE_KEY = 'login_bloqueado_hasta';

  username = '';
  password = '';
  showPassword = false;
  loading = false;
  errorMessage = '';
  bloqueadoSegundos = 0;

  private intervalId: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.restaurarBloqueoDesdeStorage();
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  private restaurarBloqueoDesdeStorage(): void {
    const guardado = localStorage.getItem(this.LOCK_STORAGE_KEY);
    if (!guardado) return;

    const bloqueadoHasta = Number(guardado);
    const restantes = Math.ceil((bloqueadoHasta - Date.now()) / 1000);

    if (restantes > 0) {
      this.iniciarContadorBloqueo(restantes, false);
      this.errorMessage = `Cuenta bloqueada temporalmente. Espera ${this.bloqueadoSegundos} segundos.`;
      this.cdr.detectChanges();
    } else {
      localStorage.removeItem(this.LOCK_STORAGE_KEY);
    }
  }

  private iniciarContadorBloqueo(segundos: number, guardarEnStorage = true): void {
    this.limpiarContador();
    this.bloqueadoSegundos = segundos > 0 ? segundos : 30;

    if (guardarEnStorage) {
      const bloqueadoHasta = Date.now() + this.bloqueadoSegundos * 1000;
      localStorage.setItem(this.LOCK_STORAGE_KEY, String(bloqueadoHasta));
    }

    this.intervalId = setInterval(() => {
      const guardado = localStorage.getItem(this.LOCK_STORAGE_KEY);
      if (guardado) {
        const restantes = Math.ceil((Number(guardado) - Date.now()) / 1000);
        if (restantes > 0) {
          this.bloqueadoSegundos = restantes;
          this.errorMessage = `Demasiados intentos fallidos. Espera ${this.bloqueadoSegundos} segundos.`;
        } else {
          this.finalizarBloqueo();
        }
      } else if (this.bloqueadoSegundos > 1) {
        this.bloqueadoSegundos--;
        this.errorMessage = `Demasiados intentos fallidos. Espera ${this.bloqueadoSegundos} segundos.`;
      } else {
        this.finalizarBloqueo();
      }
      this.cdr.detectChanges();
    }, 1000);
  }

  private finalizarBloqueo(): void {
    this.bloqueadoSegundos = 0;
    this.errorMessage = '';
    localStorage.removeItem(this.LOCK_STORAGE_KEY);
    this.limpiarContador();
  }

  private limpiarContador(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  onSubmit(event?: Event): void {
    event?.preventDefault();
    this.errorMessage = '';

    if (this.bloqueadoSegundos > 0) {
      this.errorMessage = `Cuenta bloqueada temporalmente. Espera ${this.bloqueadoSegundos}s.`;
      this.cdr.detectChanges();
      return;
    }

    if (!this.username.trim()) {
      this.errorMessage = 'Falta ingresar tu usuario.';
      this.cdr.detectChanges();
      return;
    }

    if (!this.password.trim()) {
      this.errorMessage = 'Falta ingresar tu contraseña.';
      this.cdr.detectChanges();
      return;
    }

    this.loading = true;
    this.cdr.detectChanges();

    this.authService.login({ username: this.username.trim(), password: this.password }).subscribe({
      next: () => {
        this.loading = false;
        this.finalizarBloqueo();
        this.router.navigate(['/dashboard']);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        const backendMsg =
          err.error?.message ||
          err.error?.mensaje ||
          (typeof err.error === 'string' ? err.error : '');

        if (err.status === 429) {
          const match = typeof backendMsg === 'string' ? backendMsg.match(/(\d+)\s*segundos/) : null;
          const segs = match ? Number(match[1]) : 30;
          this.iniciarContadorBloqueo(segs, true);
          this.errorMessage = `Demasiados intentos fallidos. Espera ${this.bloqueadoSegundos} segundos.`;
        } else if (err.status === 400) {
          this.errorMessage = backendMsg || 'Falta completar los datos de inicio de sesión.';
        } else if (err.status === 401) {
          this.errorMessage = backendMsg || 'Contraseña incorrecta o credenciales inválidas.';
        } else if (err.status === 0) {
          this.errorMessage =
            'No se pudo conectar con el servidor. Verifica que el backend esté activo.';
        } else {
          this.errorMessage = backendMsg || 'Ocurrió un error al iniciar sesión.';
        }

        this.cdr.detectChanges();
      }
    });
  }

  ngOnDestroy(): void {
    this.limpiarContador();
  }
}