import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface DetalleVentaReporte {
  idDetalle?: number;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  producto?: {
    idProducto?: number;
    codigo?: string;
    nombre: string;
  };
}

export interface VentaReporte {
  idVenta?: number;
  id?: number;
  nroComprobante: string;
  fecha: string;
  cliente: string;
  total: number;
  usuario?: {
    nombre?: string;
    username?: string;
  };
  detalles?: DetalleVentaReporte[];
}

@Injectable({
  providedIn: 'root',
})
export class Reporte {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl;

  listarVentasPorRango(desde: string, hasta: string): Observable<VentaReporte[]> {
    const params = new HttpParams()
      .set('desde', desde)
      .set('hasta', hasta);

    return this.http.get<VentaReporte[]>(`${this.baseUrl}/reportes/ventas`, { params });
  }


}