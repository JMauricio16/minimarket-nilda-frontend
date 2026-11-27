import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  UsuarioService,
  Usuario,
  UsuarioRequest,
  RolUsuario,
} from '../../core/services/usuario';

export interface UsuarioFila {
  id: number;
  nombre: string;
  username: string;
  rol: RolUsuario;
  activo: boolean;
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.html',
  styleUrl: './users.css',
})
export class Users implements OnInit {
  private usuarioService = inject(UsuarioService);
  private cdr = inject(ChangeDetectorRef);

  usuarios: UsuarioFila[] = [];
  searchTerm = '';
  selectedRol = '';

  loading = true;
  saving = false;
  deleting = false;
  errorMessage = '';
  successMessage = '';

  showFormModal = false;
  isEditing = false;
  editingId: number | null = null;
  formError = '';

  formData = {
    nombre: '',
    username: '',
    password: '',
    rol: 'VENDEDOR' as RolUsuario,
    activo: true,
  };

  showDeleteModal = false;
  usuarioAEliminar: UsuarioFila | null = null;
  deleteError = '';

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.loading = true;
    this.errorMessage = '';

    this.usuarioService.listar().subscribe({
      next: (data) => {
        this.usuarios = (data || []).map((u) => this.mapearUsuario(u));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err.error?.mensaje ||
          err.error?.message ||
          'No se pudo cargar la lista de usuarios desde el servidor.';
        this.cdr.detectChanges();
      },
    });
  }

  private mapearUsuario(u: Usuario): UsuarioFila {
    return {
      id: u.id ?? u.idUsuario ?? 0,
      nombre: u.nombre,
      username: u.username,
      rol: u.rol,
      activo: u.activo ?? true,
    };
  }

  get usuariosFiltrados(): UsuarioFila[] {
    return this.usuarios.filter((u) => {
      const term = this.searchTerm.toLowerCase().trim();
      const matchTexto =
        !term ||
        u.nombre.toLowerCase().includes(term) ||
        u.username.toLowerCase().includes(term);

      const matchRol = !this.selectedRol || u.rol === this.selectedRol;
      return matchTexto && matchRol;
    });
  }

  abrirModalCrear(): void {
    this.isEditing = false;
    this.editingId = null;
    this.formError = '';
    this.formData = {
      nombre: '',
      username: '',
      password: '',
      rol: 'VENDEDOR',
      activo: true,
    };
    this.showFormModal = true;
  }

  abrirModalEditar(user: UsuarioFila): void {
    this.isEditing = true;
    this.editingId = user.id;
    this.formError = '';
    this.formData = {
      nombre: user.nombre,
      username: user.username,
      password: '',
      rol: user.rol,
      activo: user.activo,
    };
    this.showFormModal = true;
  }

  cerrarModalForm(): void {
    if (this.saving) return;
    this.showFormModal = false;
    this.formError = '';
  }

  guardarUsuario(): void {
    this.formError = '';

    const nombre = this.formData.nombre.trim();
    const username = this.formData.username.trim();
    const password = this.formData.password.trim();

    if (!nombre || !username) {
      this.formError = 'El nombre y el usuario son obligatorios.';
      return;
    }

    if (!this.isEditing && password.length < 4) {
      this.formError = 'Ingresa una contraseña de al menos 4 caracteres.';
      return;
    }

    const payload: UsuarioRequest = {
      nombre,
      username,
      rol: this.formData.rol,
      activo: this.formData.activo,
      ...(password ? { password } : {}),
    };

    this.saving = true;

    const request$ =
      this.isEditing && this.editingId !== null
        ? this.usuarioService.actualizar(this.editingId, payload)
        : this.usuarioService.crear(payload);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.showFormModal = false;
        this.successMessage = this.isEditing
          ? 'Usuario actualizado correctamente.'
          : 'Usuario registrado correctamente.';
        this.cdr.detectChanges();
        this.cargarUsuarios();
        setTimeout(() => {
          this.successMessage = '';
          this.cdr.detectChanges();
        }, 3500);
      },
      error: (err) => {
        this.saving = false;
        this.formError =
          err.error?.mensaje ||
          err.error?.message ||
          'No se pudo guardar el usuario.';
        this.cdr.detectChanges();
      },
    });
  }

  abrirModalEliminar(user: UsuarioFila): void {
    this.usuarioAEliminar = user;
    this.deleteError = '';
    this.showDeleteModal = true;
  }

  cerrarModalEliminar(): void {
    if (this.deleting) return;
    this.showDeleteModal = false;
    this.usuarioAEliminar = null;
    this.deleteError = '';
  }

  confirmarEliminar(): void {
    if (!this.usuarioAEliminar) return;

    this.deleting = true;
    this.deleteError = '';
    const id = this.usuarioAEliminar.id;
    const nombreUser = this.usuarioAEliminar.nombre;

    this.usuarioService.eliminar(id).subscribe({
      next: () => {
        this.deleting = false;
        this.showDeleteModal = false;
        this.usuarioAEliminar = null;
        this.successMessage = `Usuario "${nombreUser}" eliminado.`;
        this.cdr.detectChanges();
        this.cargarUsuarios();
        setTimeout(() => {
          this.successMessage = '';
          this.cdr.detectChanges();
        }, 3500);
      },
      error: (err) => {
        this.deleting = false;
        this.deleteError =
          err.error?.mensaje ||
          err.error?.message ||
          'No se pudo eliminar el usuario.';
        this.cdr.detectChanges();
      },
    });
  }
}