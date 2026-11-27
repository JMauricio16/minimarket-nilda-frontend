import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface ProductoStockCritico {
  id?: number;
  idProducto?: number;
  codigo?: string;
  nombre: string;
  stock: number;
  stockMinimo?: number;
}

export interface VentaDiaria {
  fecha?: string;
  dia?: string;
  total?: number;
  monto?: number;
}

export interface DashboardResumen {
  ventasHoy?: number;
  totalVentasHoy?: number;
  totalVentas?: number;
  totalProductos?: number;
  cantidadProductos?: number;
  productosStockBajo?: number;
  cantidadStockCritico?: number;
  stockCritico?: number | ProductoStockCritico[];
  productosCriticos?: ProductoStockCritico[];
  productosStockCritico?: ProductoStockCritico[];
  ventasSemana?: VentaDiaria[];
  ventasUltimosDias?: VentaDiaria[];
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/dashboard`;

  getResumen(): Observable<DashboardResumen> {
    return this.http.get<DashboardResumen>(`${this.apiUrl}/resumen`);
  }
}