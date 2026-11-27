import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface Producto {
  id?: number;
  idProducto?: number;
  codigo?: string;
  nombre: string;
  categoria?: string | { id?: number; idCategoria?: number; nombre?: string };
  categoriaNombre?: string;
  idCategoria?: number;
  unidad?: string;
  unidadMedida?: string | { id?: number; idUnidad?: number; abreviatura?: string; nombre?: string };
  idUnidad?: number;
  ud?: string;
  precioCompra: number;
  precioVenta: number;
  stock: number;
  stockMinimo?: number;
  estado?: string;
  activo?: boolean;
}

export interface ProductoRequest {
  codigo?: string;
  nombre: string;
  idCategoria?: number;
  categoria?: { idCategoria: number };
  idUnidad?: number;
  unidadMedida?: { idUnidad: number };
  precioCompra: number;
  precioVenta: number;
  stock?: number;
  stockMinimo?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ProductoService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/productos`;

  private normalizarPayload(payload: ProductoRequest) {
  const idCat = payload.idCategoria ?? payload.categoria?.idCategoria;
  const idUni = payload.idUnidad ?? payload.unidadMedida?.idUnidad;
  return {
    ...payload,
    stock: payload.stock ?? 0,
    ...(idCat ? { categoria: { idCategoria: Number(idCat) } } : {}),
    ...(idUni ? { unidadMedida: { idUnidad: Number(idUni) } } : {})
  };
}

  listar(): Observable<Producto[]> {
    return this.http.get<Producto[]>(this.apiUrl);
  }

  crear(payload: ProductoRequest): Observable<Producto> {
    return this.http.post<Producto>(this.apiUrl, this.normalizarPayload(payload));
  }

  actualizar(id: number, payload: ProductoRequest): Observable<Producto> {
    return this.http.put<Producto>(`${this.apiUrl}/${id}`, this.normalizarPayload(payload));
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}