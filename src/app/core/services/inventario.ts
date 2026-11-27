import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface EntradaInventarioRequest {
  idProducto: number;
  cantidad: number;
  motivo?: string;
}

export interface MovimientoInventarioResponse {
  idMovimiento?: number;
  cantidad: number;
  tipo: 'ENTRADA' | 'SALIDA';
  motivo?: string;
}

@Injectable({
  providedIn: 'root',
})
export class Inventario {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/inventario`;

  registrarEntrada(payload: EntradaInventarioRequest): Observable<MovimientoInventarioResponse> {
    return this.http.post<MovimientoInventarioResponse>(`${this.apiUrl}/entradas`, payload);
  }
}