import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export type RolUsuario = 'ADMIN' | 'VENDEDOR';

export interface Usuario {
  id?: number;
  idUsuario?: number;
  nombre: string;
  username: string;
  rol: RolUsuario;
  activo?: boolean;
}

export interface UsuarioRequest {
  nombre: string;
  username: string;
  password?: string;
  rol: RolUsuario;
  activo?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class UsuarioService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/usuarios`;

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.apiUrl);
  }

  crear(payload: UsuarioRequest): Observable<Usuario> {
    return this.http.post<Usuario>(this.apiUrl, payload);
  }

  actualizar(id: number, payload: UsuarioRequest): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}/${id}`, payload);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}