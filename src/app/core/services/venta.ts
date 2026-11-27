import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface ItemVentaRequest {
  idProducto: number;
  cantidad: number;
}

export interface VentaRequest {
  cliente?: string;
  items: ItemVentaRequest[];
}

export interface VentaResponse {
  idVenta?: number;
  id?: number;
  nroComprobante: string;
  fecha?: string;
  cliente: string;
  total: number;
}

@Injectable({
  providedIn: 'root',
})
export class Venta {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/ventas`;

  registrarVenta(payload: VentaRequest): Observable<VentaResponse> {
    return this.http.post<VentaResponse>(this.apiUrl, payload);
  }

  descargarComprobante(idVenta: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${idVenta}/comprobante`, {
      responseType: 'blob',
    });
  }
}